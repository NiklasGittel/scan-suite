import type { ChannelModel, ConfirmChannel, Message } from "amqplib";
import { openConnection } from "./connectionHandler";
import ensureExchangesInitialized from "./topology";
import { SCANS_EXCHANGE, SITE_EXCHANGE } from "./constants";

let channel: ConfirmChannel | undefined;

const returnedMsgIds = new Set<string>();

const handleUnroutable = (msg: Message) => {
    if (msg.properties.messageId) returnedMsgIds.add(msg.properties.messageId);
    console.warn(`[amqp] unroutable ${msg.fields.exchange}/${msg.fields.routingKey}`);
};

const setup = async (model: ChannelModel) => {
    channel = await model.createConfirmChannel();
    await ensureExchangesInitialized(channel);
    channel.on('return', handleUnroutable);
}

const publish = (exchange: string, routingKey: string, body: unknown) =>
    new Promise<void>((resolve, reject) => {
        if (!channel) return reject(new Error('RabbitMQ not connected'));
        const messageId = crypto.randomUUID();
        const isPublished = channel.publish(
            exchange,
            routingKey,
            Buffer.from(JSON.stringify(body)),
            { mandatory: true, persistent: true, messageId },
            (err) => {
                if (err) return reject(err);                       // broker nacked
                if (returnedMsgIds.delete(messageId))                    // came back unrouted
                    return reject(new Error(`unroutable: ${exchange}/${routingKey}`));
                resolve();
            },
        );
        if (!isPublished) console.warn('[amqp] write buffer full');
    });

export const publishSiteMsg  = (rk: string, body: unknown) => publish(SITE_EXCHANGE, rk, body);
export const publishScanMsg  = (rk: string, body: unknown) => publish(SCANS_EXCHANGE, rk, body);


const connection = await openConnection(setup);
connection.on('disconnect', () => { channel = undefined; });

