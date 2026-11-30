import { openConnection } from "@/mq/connectionHandler";
import { listen, shutdown } from "@/mq/listenerSetup";
import ensureExchangesInitialized from "@/mq/topology";
import { SITE_DL_EXCHANGE, SITE_EXCHANGE, SITE_VERIFICATION_DL_RK, SITE_VERIFICATION_REQUESTED_RK, VERIFICATION_DL_QUEUE, VERIFICATION_REQUESTS_QUEUE } from "@/mq/constants";
import type { Channel, ChannelModel, ConsumeMessage } from "amqplib"
import { isEmptyMsg } from "@/mq/utils";
import { verifySite } from "@/frontend/features/verification";
import { siteVerificationRequestSchema } from "./types";
import { getSite, markSiteChecked, markSiteVerificationFailed, markSiteVerified } from "@/frontend/db/queries/sites";

const consumers: { channel: Channel, consumerTag: string }[] = [];

const ensureQueuesRegistered = async (channel: Channel) => {
    await channel.assertQueue(VERIFICATION_REQUESTS_QUEUE, {
        durable: true, deadLetterExchange: SITE_DL_EXCHANGE, arguments: {
            'x-queue-type': 'quorum',
            'x-delivery-limit': 5,
        },
    });
    await channel.bindQueue(VERIFICATION_REQUESTS_QUEUE, SITE_EXCHANGE, SITE_VERIFICATION_REQUESTED_RK);

    await channel.assertQueue(VERIFICATION_DL_QUEUE, {
        durable: true, arguments: {
            'x-queue-type': 'quorum',
        }
    });
    await channel.bindQueue(VERIFICATION_DL_QUEUE, SITE_DL_EXCHANGE, SITE_VERIFICATION_DL_RK);
};

const setup = async (model: ChannelModel) => {
    const channel = await model.createChannel();
    await ensureExchangesInitialized(channel);
    await ensureQueuesRegistered(channel);
    await channel.close();

    try {
        const { channel, consumerTag } = await listen(model, VERIFICATION_REQUESTS_QUEUE, onConsumeRequested, "site-verification-requested");
        consumers.push({ channel, consumerTag });
    } catch (err) {
        console.error("Error during setup:", err);
    }
};

const onConsumeRequested = async (msg: ConsumeMessage, channel: Channel) => {
    try {
        if (isEmptyMsg(msg)) {
            console.warn("Received empty message");
            channel.nack(msg, false, false); // drop msg
            return;
        }
        console.log(`Received site verification request: ${msg.content.toString()}`);

        const raw = JSON.parse(msg.content.toString());
        const parsed = siteVerificationRequestSchema.safeParse(raw);
        if (!parsed.success) {
            console.error("Invalid site verification request:", parsed.error);
            channel.nack(msg, false, false); // drop msg
            return;
        }

        let site;
        try {
            site = await getSite(parsed.data.siteId);
        } catch (err) {
            console.error("Error fetching site:", err);
            return channel.nack(msg, false, true);
        }

        if (!site) {
            return channel.nack(msg, false, false);
        }

        // TODO: add explicit attempt check instead of relying on the implicit one
        const result = await verifySite(site, parsed.data.method);
        if (result.success) {
            await markSiteVerified(parsed.data.siteId, parsed.data.method);
            console.log("Site verified successfully:", parsed.data.siteId);
            channel.ack(msg);
            return;
        }

        console.warn("Site verification failed:", result.reason);
        if (site.verificationAttempts < 5) {
            await markSiteChecked(parsed.data.siteId, new Date(Date.now() + 1000 * 60 * 60), parsed.data.method);
            console.log("Incremented verification attempts for site:", parsed.data.siteId, "Current: ", site.verificationAttempts + 1);
        } else {
            await markSiteVerificationFailed(parsed.data.siteId, result.reason);
            console.log("Max verification attempts reached for site:", parsed.data.siteId);
        }
        channel.ack(msg);
    } catch (err) {
        if (err instanceof SyntaxError) {
            console.error("Invalid JSON:", err);
            channel.nack(msg, false, false);
            return;
        }
        console.error("Error processing requested message:", err);
        channel.nack(msg, false, false);
    }
};

const connection = await openConnection(setup);

process.once('SIGINT', () => shutdown(connection, consumers));
process.once('SIGTERM', () => shutdown(connection, consumers));