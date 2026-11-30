// Shared topology for the playground. Both sender and consumer call
// declareTopology() on startup: AMQP declarations are idempotent, so whichever
// process boots first creates everything and nothing needs setting up by hand.
import { connect, type Channel } from 'amqplib';

export const RABBITMQ_URL = process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672';

// Publishers publish to an EXCHANGE with a routing key; they never name a queue.
// Queues bind to the exchange with a pattern. That indirection is the whole point:
// you can add a consumer later without touching the publisher.
export const EXCHANGE = 'scans';
export const DLX = 'scans.dlx';
export const DEAD_QUEUE = 'scan.dead';

export const QUEUES = {
    http: { name: 'scan.http', pattern: 'scan.requested.http.#' },
    browser: { name: 'scan.browser', pattern: 'scan.requested.browser.#' },
} as const;

export type Runtime = keyof typeof QUEUES;

export const routingKey = (runtime: Runtime, slug: string) => `scan.requested.${runtime}.${slug}`;

export const openConnection = async () => {
    // recovery: true gives automatic reconnect with backoff (amqplib >= 1.1)
    const conn = await connect(RABBITMQ_URL, { recovery: true });
    conn.on('disconnect', (err) => console.warn(`[amqp] disconnected: ${err.message}`));
    conn.on('reconnect-scheduled', ({ attempt, delay }) =>
        console.warn(`[amqp] reconnect #${attempt} in ${delay}ms`));
    return conn;
};

export const declareTopology = async (ch: Channel) => {
    // durable: the exchange/queue definition survives a broker restart
    await ch.assertExchange(EXCHANGE, 'topic', { durable: true });
    await ch.assertExchange(DLX, 'topic', { durable: true });

    // where rejected messages end up, so a poison message is parked, not lost
    await ch.assertQueue(DEAD_QUEUE, { durable: true });
    await ch.bindQueue(DEAD_QUEUE, DLX, '');

    for (const { name, pattern } of Object.values(QUEUES)) {
        await ch.assertQueue(name, { durable: true, deadLetterExchange: DLX });
        await ch.bindQueue(name, EXCHANGE, pattern);
    }
};
