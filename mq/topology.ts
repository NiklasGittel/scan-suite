import { Channel } from "amqplib";
import { SCANS_EXCHANGE, SCANS_DL_EXCHANGE, SITE_EXCHANGE, SITE_DL_EXCHANGE } from "./constants";

const exchanges = [
    { name: SCANS_EXCHANGE, type: 'topic', durable: true },
    { name: SCANS_DL_EXCHANGE, type: 'topic', durable: true },
    { name: SITE_EXCHANGE, type: 'topic', durable: true },
    { name: SITE_DL_EXCHANGE, type: 'topic', durable: true },
];

/// Ensures that the necessary exchanges and queues are initialized in the message broker. Idempotent.
const ensureExchangesInitialized = async (channel: Channel) => {
    for (const exchange of exchanges) {
        await channel.assertExchange(exchange.name, exchange.type, { durable: exchange.durable });
    }
}

export default ensureExchangesInitialized;