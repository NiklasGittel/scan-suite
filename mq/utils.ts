import type { ConsumeMessage } from "amqplib";

export const isEmptyMsg = (msg: ConsumeMessage) => {
    return msg.content.toString().trim().length === 0;
};