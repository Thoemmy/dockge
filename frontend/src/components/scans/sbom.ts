/** Download an image's SBOM (backend/sbom.ts), shared by the menus that offer it */
import { getCurrentInstance, ref } from "vue";
import { useI18n } from "vue-i18n";
import { backupTransferURL } from "../volumes/volumes";

export const SBOM_FORMATS = [
    {
        key: "cyclonedx",
        label: "CycloneDX (JSON)",
    },
    {
        key: "spdx",
        label: "SPDX (JSON)",
    },
];

/**
 * The agent lets Trivy make the file first (this can take a minute), then
 * the browser downloads it with the ticket it got back
 * @returns The format being made, and download()
 */
export function useSbomDownload() {
    const { t } = useI18n();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const root = getCurrentInstance()?.proxy?.$root as any;
    const making = ref("");

    /**
     * Make and download the SBOM
     * @param endpoint Host
     * @param imageId Image ID
     * @param format cyclonedx or spdx
     */
    function download(endpoint: string, imageId: string, format: string) {
        making.value = format;
        root.emitAgent(endpoint, "sbomTicket", imageId, format, (res: { ok: boolean; msg?: string; ticket?: string; file?: string }) => {
            making.value = "";
            if (!res.ok || !res.ticket) {
                // Trivy's own message is not a translation key
                root.toastError(res.msg === "scansOff" ? t("scansOff") : t("sbomFailed", [ res.msg ?? "" ]));
                return;
            }
            const link = document.createElement("a");
            link.href = backupTransferURL("download", res.ticket, endpoint, undefined, "sbom");
            link.download = res.file ?? `sbom-${format}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
        });
    }

    return {
        making,
        download,
    };
}
