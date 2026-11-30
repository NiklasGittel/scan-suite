# RabbitMQ playground

Throwaway scripts for learning the AMQP primitives before wiring any of this into
scan-suite. Nothing here touches Postgres or the app.

## Topology

```
exchange "scans" (topic)
  scan.requested.http.#     -> queue scan.http
  scan.requested.browser.#  -> queue scan.browser

both queues dead-letter to:
exchange "scans.dlx" (fanout) -> queue scan.dead
```

Declared in `topology.ts` and asserted by both the sender and the consumer on
startup. AMQP declarations are idempotent, so there is nothing to set up by hand.

## Run it

```bash
docker compose up -d rabbitmq      # management UI: http://localhost:15672 (guest/guest)

bun playground/rabbitmq/consumer.ts            # terminal 1: the http fleet
bun playground/rabbitmq/consumer.ts browser    # terminal 2: the browser fleet
bun playground/rabbitmq/sender.ts 6            # terminal 3: publish 6 messages
```

`WORK_MS=5000` on a consumer makes each fake scan take longer, which is handy for
watching queue depth build up in the management UI.

## The five experiments

**1. Topic routing.** Send 6. Messages 3 and 6 use a `browser` routing key and
land in `scan.browser`; the rest go to `scan.http`. The sender never names a
queue — it only publishes a routing key, and the bindings decide the rest.

**2. Fair dispatch.** Start *two* `consumer.ts` (no argument) in separate
terminals, then send 6. Each takes one message at a time, because of
`ch.prefetch(1)`. Comment that line out, re-run, and watch one consumer swallow
everything while the other idles.

**3. Redelivery after a crash.** This is the important one.

```bash
bun playground/rabbitmq/sender.ts 1
bun playground/rabbitmq/consumer.ts http --crash   # dies mid-message, never acks
bun playground/rabbitmq/consumer.ts http           # same message, now REDELIVERED
```

The message was never acked, so the broker put it back when the connection
dropped. This is what replaces the lease + reaper you would write by hand with a
Postgres queue — and it's the reason a worker must ack *after* the work is
durably recorded, not before.

**4. Dead-lettering.** `--fail` nacks with `requeue: false`, so the message goes
to the DLX instead of back on the queue:

```bash
bun playground/rabbitmq/sender.ts 1
bun playground/rabbitmq/consumer.ts http --fail
docker exec scan-suite-rabbitmq-1 rabbitmqctl list_queues name messages
```

`scan.dead` now holds it. Requeueing a message that always fails would loop
forever, which is why poison messages need somewhere to park.

**5. Durability.** Send messages with no consumer running, then
`docker compose restart rabbitmq`. They survive, because the queue is `durable`
and the message is `persistent`. Drop either one and they vanish — and note that
`persistent` alone is not enough, which is the usual way people lose messages.

## Things worth noticing in the code

- Publishers publish to an **exchange** with a routing key, never to a queue.
  `sendToQueue` exists but bypasses routing — avoid it.
- `createConfirmChannel()` + a publish callback is how you learn whether the
  broker actually accepted a message. A plain channel's `publish()` returns
  `true` even when the message is lost.
- `mandatory: true` plus the `return` listener surfaces messages whose routing
  key matches no binding. Without it they are dropped silently. Try sending with
  a typo'd routing key to see it fire.
- `noAck: false` (the default in `consume`) is what makes experiment 3 work.
  `noAck: true` acks on *delivery*, so a crash loses the job.
- The message carries `{ scanId }`, not the job payload. In the real system the
  state lives in Postgres and the message is only a nudge.

## Next

Once experiment 3 makes sense, go to step 2 of the build plan: put the real
topology in the project, add the `scans` queue columns, and write the publisher
into the server action.
