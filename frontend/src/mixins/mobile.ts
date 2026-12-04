import { defineComponent } from "vue";

/** Same as Bootstrap's `md` breakpoint: below it the stack list sidebar is hidden */
const MOBILE_QUERY = "(max-width: 767.98px)";

/**
 * `$root.isMobile`: true on narrow screens. Also sets `mobile` on <body>
 * for styles outside the app root (toasts).
 */
export default defineComponent({
    data() {
        const query = window.matchMedia(MOBILE_QUERY);
        return {
            isMobile: query.matches,
            mobileQuery: query,
        };
    },

    watch: {
        isMobile: {
            handler(value: boolean) {
                document.body.classList.toggle("mobile", value);
            },
            immediate: true,
        },
    },

    mounted() {
        this.mobileQuery.addEventListener("change", this.onMobileQueryChange);
    },

    unmounted() {
        this.mobileQuery.removeEventListener("change", this.onMobileQueryChange);
    },

    methods: {
        /**
         * Track the breakpoint
         * @param event Media query change
         * @returns {void}
         */
        onMobileQueryChange(event: MediaQueryListEvent) {
            this.isMobile = event.matches;
        },
    },
});
