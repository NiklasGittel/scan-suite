import { Channel, ChannelModel, ConsumeMessage, RecoveringChannelModel } from "amqplib";

export const listen = async (model: ChannelModel, queue: string, handler: (msg: ConsumeMessage, channel: Channel) => Promise<void>, consumerTag: string, prefetch: number = 1) => {
    const channel = await model.createChannel();
    await channel.prefetch(prefetch);
    await channel.consume(queue, async (msg) => {
        if (!msg) {
            console.error(`[amqp] consumer on ${queue} was cancelled by the broker`);
            process.exit(1);
        }
        try {
            await handler(msg, channel);
        } catch (err) {
            console.error(`[amqp] handler threw on ${queue}`, err);
            channel.nack(msg, false, false);
        }
    }, { noAck: false, consumerTag });
    return { channel, consumerTag };
};

export const shutdown = async (connection: RecoveringChannelModel, consumers: { channel: Channel; consumerTag: string }[]) => {
    setTimeout(() => process.exit(1), 10_000).unref();
    try {
        await Promise.allSettled(consumers.map(async c => await c.channel.close()));
        await connection.close();
        process.exit(0);
    } catch (err) {
        console.error("Error during shutdown:", err);
        process.exit(1);
    }
};