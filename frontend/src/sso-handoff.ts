/**
 * Back from single sign-on, Kontama's session token is in the address's
 * fragment (/#sso_token=…). It is taken out here, before the router starts:
 * the router's first navigation would otherwise write the address back,
 * token and all, into the history.
 */
let token = "";
if (window.location.hash.startsWith("#sso_token=")) {
    token = decodeURIComponent(window.location.hash.slice("#sso_token=".length));
    history.replaceState(history.state, "", window.location.pathname + window.location.search);
}

/** The token from the fragment, once; "" when there was none */
export function takeSsoToken(): string {
    const t = token;
    token = "";
    return t;
}
