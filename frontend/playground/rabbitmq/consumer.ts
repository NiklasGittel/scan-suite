// Consumes fake scan requests. Start several in separate terminals.
//
//   bun playground/rabbitmq/consumer.ts                # the scan.http queue
//   bun playground/rabbitmq/consumer.ts browser        # the scan.browser queue
//   bun playground/rabbitmq/consumer.ts http --crash   # die mid-message, no ack
//   bun playground/rabbitmq/consumer.ts http --fail    # reject -> scan.dead
import { QUEUES, declareTopology, openConnection, type Runtime } from './topology';

const runtime = (process.argv[2] && !process.argv[2].startsWith('--')
    ? process.argv[2]
    : 'http') as Runtime;

const target = QUEUES[runtime];
if (!target) throw new Error(`unknown runtime "${runtime}" - use ${Object.keys(QUEUES).join(' or ')}`);

const CRASH = process.argv.includes('--crash');
const FAIL = process.argv.includes('--fail');
const WORK_MS = Number(process.env.WORK_MS ?? 2000);

const id = `${runtime}:${process.pid}`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const main = async () => {
    const conn = await openConnection();
    const ch = await conn.createChannel();
    await declareTopology(ch);

    // Hand this consumer one message at a time. The default is unlimited, which
    // means the first consumer to connect grabs the entire queue and every other
    // consumer sits idle. This single line is what makes work spread out.
    await ch.prefetch(1);

    console.log(`[${id}] waiting on ${target.name}  (ctrl-c to quit)`);

    // noAck: false -> the broker keeps the message in "unacked" state until we
    // ack it. If this process dies first, the broker puts it back on the queue.
    // That replaces the lease + reaper you'd write by hand with a DB queue.
    await ch.consume(
        target.name,
        async (msg) => {
            if (!msg) return; // consumer was cancelled

            const body = JSON.parse(msg.content.toString());
            const again = msg.fields.redelivered ? '  (REDELIVERED)' : '';
            console.log(`[${id}] recv  n=${body.n}  key=${msg.fields.routingKey}${again}`);

            if (CRASH) {
                console.log(`[${id}] dying without ack - another consumer should get this`);
                process.exit(1);
            }

            await sleep(WORK_MS); // stand-in for the real scan

            if (FAIL) {
                // requeue: false sends it to the dead-letter exchange. Requeueing
                // a message that always fails just loops forever.
                ch.nack(msg, false, false);
                console.log(`[${id}] nack  n=${body.n} -> ${'scan.dead'}`);
                return;
            }

            // ack only after the work is done and durably recorded
            ch.ack(msg);
            console.log(`[${id}] done  n=${body.n}`);
        },
        { noAck: false },
    );

    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
        process.on(signal, async () => {
            console.log(`\n[${id}] shutting down`);
            await ch.close().catch(() => {});
            await conn.close().catch(() => {});
            process.exit(0);
        });
    }
};

await main();
