/**
 * Icons: the SVG paths of Font Awesome's free solid set, drawn by a small
 * component of our own instead of the fontawesome-svg-core runtime.
 *
 * <font-awesome-icon icon="rocket" spin fixed-width title="..." /> gives the
 * same markup as before (svg.svg-inline--fa.fa-rocket[data-icon=rocket]).
 *
 * To add an icon, add its name to the import below and to ALL_ICONS.
 */
import { defineComponent, h, type PropType } from "vue";
import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import {
    faArrowAltCircleUp,
    faCog,
    faEdit,
    faEye,
    faEyeSlash,
    faList,
    faPause,
    faStop,
    faPlay,
    faPlus,
    faBoxArchive,
    faClockRotateLeft,
    faHardDrive,
    faFolder,
    faRotateLeft,
    faFolderOpen,
    faCircleInfo,
    faSearch,
    faTachometerAlt,
    faTimes,
    faTimesCircle,
    faTrash,
    faCheckCircle,
    faStream,
    faSave,
    faExclamationCircle,
    faBullhorn,
    faArrowsAltV,
    faUnlink,
    faQuestionCircle,
    faImages,
    faUpload,
    faCopy,
    faCheck,
    faFile,
    faAward,
    faLink,
    faChevronDown,
    faChevronUp,
    faSignOutAlt,
    faPen,
    faExternalLinkSquareAlt,
    faSpinner,
    faUndo,
    faPlusCircle,
    faAngleDown,
    faWrench,
    faLayerGroup,
    faChevronLeft,
    faChevronRight,
    faServer,
    faEllipsis,
    faArrowUpRightFromSquare,
    faHeartbeat,
    faFilter,
    faInfoCircle,
    faClone,
    faCertificate,
    faTerminal, faWarehouse, faHome, faRocket,
    faRotate,
    faThumbtack,
    faCloudArrowDown, faArrowsRotate,
    faChevronCircleRight,
    faChevronCircleDown,
    faSliders, faNetworkWired, faFileLines, faCodeCompare, faCircleExclamation,
    faExclamation, faArrowUp, faArrowLeft, faTriangleExclamation, faClipboard, faPlug,
    faArrowTurnDown, faDownload, faEraser, faArrowDown, faAlignLeft,
    faChartLine, faTable,
    faSort, faSortUp, faSortDown, faBroom, faCubes,
    faCodeBranch, faFileImport, faKey, faLinkSlash, faShapes,
    faFolderPlus, faFileCirclePlus, faFloppyDisk, faICursor,
    faSun, faMoon, faCircleHalfStroke, faLock, faUser, faShieldHalved, faBolt,
} from "@fortawesome/free-solid-svg-icons";

const ALL_ICONS: IconDefinition[] = [
    faArrowAltCircleUp,
    faCog,
    faEdit,
    faEye,
    faEyeSlash,
    faList,
    faPause,
    faStop,
    faPlay,
    faPlus,
    faBoxArchive,
    faClockRotateLeft,
    faHardDrive,
    faFolder,
    faRotateLeft,
    faFolderOpen,
    faCircleInfo,
    faSearch,
    faTachometerAlt,
    faTimes,
    faTimesCircle,
    faTrash,
    faCheckCircle,
    faStream,
    faSave,
    faExclamationCircle,
    faBullhorn,
    faArrowsAltV,
    faUnlink,
    faQuestionCircle,
    faImages,
    faUpload,
    faCopy,
    faCheck,
    faFile,
    faAward,
    faLink,
    faChevronDown,
    faChevronUp,
    faSignOutAlt,
    faPen,
    faExternalLinkSquareAlt,
    faSpinner,
    faUndo,
    faPlusCircle,
    faAngleDown,
    faWrench,
    faLayerGroup,
    faChevronLeft,
    faChevronRight,
    faServer,
    faEllipsis,
    faArrowUpRightFromSquare,
    faHeartbeat,
    faFilter,
    faInfoCircle,
    faClone,
    faCertificate,
    faTerminal,
    faWarehouse,
    faHome,
    faRocket,
    faRotate,
    faThumbtack,
    faCloudArrowDown,
    faArrowsRotate,
    faChevronCircleRight,
    faChevronCircleDown,
    faSliders,
    faNetworkWired,
    faFileLines,
    faCodeCompare,
    faCircleExclamation,
    faExclamation,
    faArrowUp,
    faArrowLeft,
    faTriangleExclamation,
    faClipboard,
    faPlug,
    faArrowTurnDown,
    faDownload,
    faEraser,
    faArrowDown,
    faAlignLeft,
    faChartLine,
    faTable,
    faSort,
    faSortUp,
    faSortDown,
    faBroom,
    faCubes,
    faCodeBranch,
    faFileImport,
    faKey,
    faLinkSlash,
    faShapes,
    faFolderPlus,
    faFileCirclePlus,
    faFloppyDisk,
    faICursor,
    faSun,
    faMoon,
    faCircleHalfStroke,
    faLock,
    faUser,
    faShieldHalved,
    faBolt,
];

/** Icons by name and by their alias names (edit, save, times, ...) */
const ICONS = new Map<string, IconDefinition>();
for (const def of ALL_ICONS) {
    ICONS.set(def.iconName, def);
    for (const alias of def.icon[2]) {
        if (typeof alias === "string") {
            ICONS.set(alias, def);
        }
    }
}

type IconProp = string | IconDefinition | [string, string];

/**
 * The definition for an icon prop: a name, ["fas", name] or a definition
 * @param icon The icon prop
 * @returns The definition, undefined for an unknown name
 */
export function findIcon(icon: IconProp | undefined | null): IconDefinition | undefined {
    if (!icon) {
        return undefined;
    }
    if (typeof icon === "string") {
        return ICONS.get(icon.replace(/^fa-/, ""));
    }
    if (Array.isArray(icon)) {
        return ICONS.get(icon[1]);
    }
    return icon;
}

let titleCount = 0;

export const FontAwesomeIcon = defineComponent({
    name: "FontAwesomeIcon",
    props: {
        icon: {
            type: [ String, Object, Array ] as PropType<IconProp>,
            default: undefined,
        },
        spin: Boolean,
        fixedWidth: Boolean,
        title: {
            type: String,
            default: "",
        },
    },
    setup(props, { attrs }) {
        const titleId = `fa-title-${++titleCount}`;
        return () => {
            const def = findIcon(props.icon);
            if (!def) {
                if (props.icon) {
                    console.error("Unknown icon:", props.icon);
                }
                return null;
            }
            const [ width, height, , , path ] = def.icon;
            const children = [];
            if (props.title) {
                children.push(h("title", { id: titleId }, props.title));
            }
            for (const d of Array.isArray(path) ? path : [ path ]) {
                children.push(h("path", { fill: "currentColor",
                    d }));
            }
            return h("svg", {
                class: [
                    "svg-inline--fa",
                    `fa-${def.iconName}`,
                    { "fa-spin": props.spin,
                        "fa-fw": props.fixedWidth },
                ],
                "aria-hidden": props.title ? undefined : (attrs["aria-hidden"] ?? "true"),
                "aria-labelledby": props.title ? titleId : undefined,
                focusable: "false",
                "data-prefix": def.prefix,
                "data-icon": def.iconName,
                role: "img",
                xmlns: "http://www.w3.org/2000/svg",
                viewBox: `0 0 ${width} ${height}`,
            }, children);
        };
    },
});
