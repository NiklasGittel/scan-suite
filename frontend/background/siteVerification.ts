import { publishSiteMsg } from "@/mq/publishers";
import { getSitesDueForVerification } from "@/frontend/db/queries/sites";
import { SITE_VERIFICATION_REQUESTED_RK } from "@/mq/constants";

const INTERVAL_MS = 1000 //* 60 * 60;
let timer: NodeJS.Timeout | undefined;
let running = false;

const tick = async () => {
    if (running) {
        console.warn("[siteVerification] skipping tick, previous run active");
        return;
    }
    running = true;
    try {
        const sites = await getSitesDueForVerification();
        console.log(`[siteVerification] ${sites.length} sites due`);

        for (const site of sites) {
            if (!site.verificationMethod) continue;
            await publishSiteMsg(SITE_VERIFICATION_REQUESTED_RK, {
                siteId: site.id,
                method: site.verificationMethod,
            });
        }
    } catch (err) {
        console.error("[siteVerification] tick failed", err);
    } finally {
        running = false;
        timer = setTimeout(tick, INTERVAL_MS);
    }
};

await tick();

const shutdown = () => {
    if (timer) clearTimeout(timer);
    process.exit(0);
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
