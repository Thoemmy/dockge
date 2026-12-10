// @ts-ignore Performance issue when using "vue-i18n", so we use "vue-i18n/dist/vue-i18n.esm-browser.prod.js", but typescript doesn't like that.
import { createI18n } from "vue-i18n/dist/vue-i18n.esm-browser.prod.js";
import en from "./lang/en.json";

/**
 * Languages besides English. Only complete translations are listed: see
 * lang/README.md before adding one.
 */
const languageList: Record<string, string> = {
    "de": "Deutsch",
};

const messages: Record<string, Record<string, unknown>> = {
    en,
};

for (const lang in languageList) {
    messages[lang] = {
        languageName: languageList[lang]
    };
}

/** Whether a language can be chosen */
const known = (lang: string | undefined) => !!lang && (lang === "en" || lang in languageList);

/**
 * The language to show: the one chosen before, if it is still offered,
 * else the browser's (de-CH → de), else English
 * @returns Language code
 */
export const currentLocale = (): string => {
    if (known(localStorage.locale)) {
        return localStorage.locale;
    }
    const browser = navigator.language;
    if (known(browser)) {
        return browser;
    }
    if (known(browser.substring(0, 2))) {
        return browser.substring(0, 2);
    }
    return "en";
};

export const i18n = createI18n({
    locale: currentLocale(),
    fallbackLocale: "en",
    silentFallbackWarn: true,
    silentTranslationWarn: true,
    messages: messages,
});
