/**
 * HTTP status code reference. Standard codes follow RFC 9110 (and the RFCs it
 * names); a few widely seen unofficial codes (nginx, Cloudflare) are marked.
 */

export type StatusGroup = "1xx" | "2xx" | "3xx" | "4xx" | "5xx" | "unofficial";

export interface HttpStatus {
  code: number;
  name: string;
  group: StatusGroup;
  summary: string;
  detail: string;
  /** Practical advice for errors; omitted when there is nothing to fix. */
  fix?: string;
  source?: string;
}

export const GROUP_LABELS: Record<StatusGroup, string> = {
  "1xx": "1xx Informational",
  "2xx": "2xx Success",
  "3xx": "3xx Redirection",
  "4xx": "4xx Client error",
  "5xx": "5xx Server error",
  unofficial: "Unofficial",
};

const S = (code: number, name: string, group: StatusGroup, summary: string, detail: string, fix?: string, source?: string): HttpStatus => ({ code, name, group, summary, detail, fix, source });

export const HTTP_STATUS_CODES: HttpStatus[] = [
  S(100, "Continue", "1xx", "The headers were received; the client should go ahead and send the body.", "Used with the Expect: 100-continue header so a client can check that the server will accept a large request before it uploads the body.", undefined, "RFC 9110"),
  S(101, "Switching Protocols", "1xx", "The server agrees to switch to the protocol the client asked for.", "Sent in reply to an Upgrade header, most commonly when a connection changes from HTTP to WebSocket.", undefined, "RFC 9110"),
  S(102, "Processing", "1xx", "The server has accepted the request and is still working on it.", "A WebDAV interim response that keeps the client from timing out on a slow request. It is rarely used.", undefined, "WebDAV"),
  S(103, "Early Hints", "1xx", "Preliminary headers, sent before the final response.", "Lets the server send Link headers early so the browser can start preloading stylesheets or scripts while the page itself is still being prepared.", undefined, "RFC 8297"),

  S(200, "OK", "2xx", "The request succeeded.", "The standard success response. For GET the body is the resource; for POST it is usually the result of the action.", undefined, "RFC 9110"),
  S(201, "Created", "2xx", "The request succeeded and a new resource was created.", "Typically returned after a POST or PUT that creates something. The Location header should point to the new resource.", undefined, "RFC 9110"),
  S(202, "Accepted", "2xx", "The request was accepted but is not finished yet.", "Used for work that happens later, such as a queued job. The response should say how to check on progress.", undefined, "RFC 9110"),
  S(203, "Non-Authoritative Information", "2xx", "The response comes from a transforming proxy, not the origin.", "The request succeeded, but a proxy has modified the content, so it may differ from the origin server's response.", undefined, "RFC 9110"),
  S(204, "No Content", "2xx", "Success, with nothing to return.", "Common for DELETE and for PUT or PATCH when the client does not need the updated resource back. The response has no body.", undefined, "RFC 9110"),
  S(205, "Reset Content", "2xx", "Success; the client should reset the form or view.", "Tells the client to clear the document view that sent the request, for example to empty a form for the next entry.", undefined, "RFC 9110"),
  S(206, "Partial Content", "2xx", "Only part of the resource is being sent.", "Returned for range requests, which are used to resume downloads and to stream video and audio.", undefined, "RFC 9110"),
  S(207, "Multi-Status", "2xx", "The body contains several separate status codes.", "A WebDAV response for requests that affect more than one resource, each with its own result.", undefined, "WebDAV (RFC 4918)"),
  S(208, "Already Reported", "2xx", "Members of a WebDAV binding were already listed.", "Avoids listing the same resources again inside a 207 Multi-Status response.", undefined, "WebDAV (RFC 5842)"),
  S(226, "IM Used", "2xx", "The response is the result of one or more instance manipulations.", "Used with delta encoding, where the server sends only the differences from a version the client already has. It is rare.", undefined, "RFC 3229"),

  S(300, "Multiple Choices", "3xx", "There are several possible responses to choose from.", "The server offers more than one representation of the resource. In practice it is rarely used and clients have no standard way to pick.", undefined, "RFC 9110"),
  S(301, "Moved Permanently", "3xx", "A permanent redirect: the resource has a new address.", "Browsers and search engines should use the new URL from the Location header from now on. For SEO it passes ranking signals to the new address. Some clients change POST to GET, so use 308 when the method must be kept.", "Use it when you change a URL or move a site. Avoid long redirect chains; point old URLs straight to the final one.", "RFC 9110"),
  S(302, "Found", "3xx", "A temporary redirect: the resource is at a different address for now.", "The client should keep using the original URL for future requests. Use it for short-term moves, such as sending a visitor to a regional page.", "If the move is permanent, use 301 or 308 so search engines update their index.", "RFC 9110"),
  S(303, "See Other", "3xx", "Get the result from another URL, using GET.", "Often returned after a POST so the browser follows a redirect to a confirmation page. Refreshing that page then does not resubmit the form.", undefined, "RFC 9110"),
  S(304, "Not Modified", "3xx", "Your cached copy is still current.", "The answer to a conditional request (If-None-Match or If-Modified-Since). The body is empty and the client reuses its cache, which saves bandwidth.", undefined, "RFC 9110"),
  S(305, "Use Proxy", "3xx", "Deprecated: access the resource through a proxy.", "Defined in early HTTP and now deprecated for security reasons. Browsers do not follow it.", undefined, "RFC 9110 (deprecated)"),
  S(307, "Temporary Redirect", "3xx", "A temporary redirect that keeps the request method.", "Like 302, but a POST stays a POST and the body is resent to the new address.", undefined, "RFC 9110"),
  S(308, "Permanent Redirect", "3xx", "A permanent redirect that keeps the request method.", "Like 301, but a POST stays a POST. Search engines treat it as a permanent move.", undefined, "RFC 9110"),

  S(400, "Bad Request", "4xx", "The server could not understand the request.", "The request was malformed: invalid syntax, a bad header, broken JSON or a request that cannot be parsed.", "Check the URL, headers and body format. Validate JSON, encode special characters and clear cookies if the header is too large.", "RFC 9110"),
  S(401, "Unauthorized", "4xx", "Authentication is missing or not valid.", "Despite the name, this is about who you are, not what you may do. The server should send a WWW-Authenticate header describing how to log in.", "Send valid credentials or a fresh token. Check that the Authorization header is present and has the right scheme.", "RFC 9110"),
  S(402, "Payment Required", "4xx", "Reserved for payment systems.", "Never given a standard meaning. Some APIs use it when a plan limit is reached or a payment has failed.", "Check the API's documentation for what it means there.", "RFC 9110"),
  S(403, "Forbidden", "4xx", "The server understood you but will not allow it.", "You are identified (or it does not matter), but you do not have permission. Logging in again will not help unless you use a different account.", "Check permissions, IP rules, file ownership and any firewall or hotlink protection. For files, confirm the web server can read them.", "RFC 9110"),
  S(404, "Not Found", "4xx", "Nothing exists at this address.", "The URL does not match any resource. It may be mistyped, removed or moved. A server may also use 404 to hide that a resource exists.", "Check the URL spelling and case. If the page moved, add a 301 redirect. If it is gone for good, 410 is more explicit.", "RFC 9110"),
  S(405, "Method Not Allowed", "4xx", "The URL does not support this HTTP method.", "For example a POST to an address that only accepts GET. The Allow header lists the methods that are permitted.", "Use a method listed in the Allow header, or enable the method on the server route.", "RFC 9110"),
  S(406, "Not Acceptable", "4xx", "The server cannot produce a response in an acceptable format.", "None of the representations match the Accept headers the client sent, such as language or content type.", "Relax the Accept headers or request a format the server supports.", "RFC 9110"),
  S(407, "Proxy Authentication Required", "4xx", "You must authenticate with the proxy first.", "Like 401, but the credentials are needed by a proxy between you and the server.", "Provide the proxy credentials in Proxy-Authorization.", "RFC 9110"),
  S(408, "Request Timeout", "4xx", "The server gave up waiting for the request.", "The client took too long to send the full request, so the server closed the connection.", "Check the network and retry. Send the request promptly on an open connection.", "RFC 9110"),
  S(409, "Conflict", "4xx", "The request conflicts with the current state.", "Common when two edits clash, an item already exists or a version number does not match.", "Fetch the latest version, resolve the conflict and send the request again.", "RFC 9110"),
  S(410, "Gone", "4xx", "The resource was removed on purpose and will not return.", "Stronger than 404: it says the removal is intentional. Search engines may drop the URL from their index a little faster than with 404.", "Use it for pages you have permanently deleted and have no replacement for.", "RFC 9110"),
  S(411, "Length Required", "4xx", "The request needs a Content-Length header.", "The server will not accept a body unless the client states its length.", "Add a Content-Length header to the request.", "RFC 9110"),
  S(412, "Precondition Failed", "4xx", "A condition in the request headers was not met.", "Raised for If-Match and similar headers, often to prevent overwriting a resource that has changed.", "Fetch the current version and its ETag, then retry.", "RFC 9110"),
  S(413, "Content Too Large", "4xx", "The request body is bigger than the server allows.", "Formerly called Payload Too Large. Common when an upload exceeds a configured limit.", "Send a smaller file, or raise the limit (for example client_max_body_size in nginx).", "RFC 9110"),
  S(414, "URI Too Long", "4xx", "The URL is longer than the server will accept.", "Often caused by very long query strings or a redirect loop that keeps appending to the URL.", "Shorten the URL, or send the data in a POST body instead.", "RFC 9110"),
  S(415, "Unsupported Media Type", "4xx", "The server does not support the request's content type.", "The Content-Type of the body is not one the endpoint can read, for example sending XML to a JSON-only API.", "Set the correct Content-Type header and format the body to match.", "RFC 9110"),
  S(416, "Range Not Satisfiable", "4xx", "The requested byte range is outside the file.", "A Range header asked for bytes the resource does not have.", "Request a valid range, or fetch the whole file.", "RFC 9110"),
  S(417, "Expectation Failed", "4xx", "The server cannot meet the Expect header.", "Usually seen when a proxy or server does not support Expect: 100-continue.", "Remove the Expect header.", "RFC 9110"),
  S(418, "I'm a teapot", "4xx", "A joke code from an April Fools' RFC.", "Defined in RFC 2324 (the Hyper Text Coffee Pot Control Protocol). RFC 9110 reserves the code, and some services use it playfully.", undefined, "RFC 2324"),
  S(421, "Misdirected Request", "4xx", "The request was sent to a server that cannot answer it.", "Can happen with HTTP/2 connection reuse when a server is not set up to serve the requested host.", "Open a new connection to the correct host.", "RFC 9110"),
  S(422, "Unprocessable Content", "4xx", "The request is well formed but its content is invalid.", "Widely used by APIs for validation errors: the JSON is valid but a field fails a rule, for example a bad email address.", "Read the response body for field errors and correct them.", "RFC 9110"),
  S(423, "Locked", "4xx", "The resource is locked.", "A WebDAV code returned when a resource cannot be changed because someone holds a lock on it.", undefined, "WebDAV (RFC 4918)"),
  S(424, "Failed Dependency", "4xx", "The request failed because a previous one failed.", "A WebDAV code for a request that depended on another action that did not succeed.", undefined, "WebDAV (RFC 4918)"),
  S(425, "Too Early", "4xx", "The server will not risk processing a request that may be replayed.", "Related to TLS early data (0-RTT), where a request could be sent twice by an attacker.", "Retry once the handshake has completed.", "RFC 8470"),
  S(426, "Upgrade Required", "4xx", "Switch to a different protocol to continue.", "The server refuses the request on the current protocol and names the one to use in the Upgrade header, such as TLS.", "Use the protocol listed in the Upgrade header.", "RFC 9110"),
  S(428, "Precondition Required", "4xx", "The server requires the request to be conditional.", "Prevents the lost-update problem by insisting on an If-Match header.", "Add an If-Match header with the ETag of the version you are changing.", "RFC 6585"),
  S(429, "Too Many Requests", "4xx", "You have sent too many requests in a short time.", "Rate limiting. The Retry-After header often says how long to wait.", "Slow down, back off and retry after the stated delay. Cache results to make fewer calls.", "RFC 6585"),
  S(431, "Request Header Fields Too Large", "4xx", "The headers are too big.", "A single header or the total of all headers exceeds the server's limit. Large cookies are a frequent cause.", "Clear cookies for the site or reduce the size of headers.", "RFC 6585"),
  S(451, "Unavailable For Legal Reasons", "4xx", "The content is blocked for legal reasons.", "Used when access is denied because of a legal demand such as a court order or censorship. The number refers to the novel Fahrenheit 451.", undefined, "RFC 7725"),

  S(500, "Internal Server Error", "5xx", "The server hit an unexpected problem.", "A generic catch-all for an error on the server, such as an unhandled exception, a bug or a misconfiguration.", "Check the server's error logs. For your own site, look at recent deploys, configuration and database connections.", "RFC 9110"),
  S(501, "Not Implemented", "5xx", "The server does not support what the request needs.", "Returned when the server does not recognise the method or lacks the feature to fulfil it.", "Use a supported method or endpoint.", "RFC 9110"),
  S(502, "Bad Gateway", "5xx", "A gateway or proxy got a bad answer from the server behind it.", "Common when a reverse proxy such as nginx cannot reach or understand the application server, which may be down or crashing.", "Check that the upstream application is running and reachable, and read the proxy and app logs.", "RFC 9110"),
  S(503, "Service Unavailable", "5xx", "The server cannot handle the request right now.", "Typically overload or planned maintenance. A Retry-After header can say when to come back. Search engines treat it as temporary.", "Wait and retry. For maintenance, return 503 with Retry-After instead of a normal page.", "RFC 9110"),
  S(504, "Gateway Timeout", "5xx", "The gateway waited too long for the upstream server.", "A proxy or load balancer did not get a response in time from the server behind it.", "Check that the upstream is fast and healthy, then raise proxy timeouts if the work legitimately takes longer.", "RFC 9110"),
  S(505, "HTTP Version Not Supported", "5xx", "The server does not support that HTTP version.", "The request used a protocol version the server refuses to handle.", "Use a supported HTTP version.", "RFC 9110"),
  S(506, "Variant Also Negotiates", "5xx", "A server configuration error in content negotiation.", "The chosen variant is itself set up to negotiate, which creates a circular reference.", "Fix the server's content negotiation setup.", "RFC 2295"),
  S(507, "Insufficient Storage", "5xx", "The server is out of space to complete the request.", "A WebDAV code returned when the server cannot store what is needed to finish the request.", "Free up disk space or raise the quota.", "WebDAV (RFC 4918)"),
  S(508, "Loop Detected", "5xx", "The server found an infinite loop.", "A WebDAV code returned when processing a request would recurse forever.", "Remove the circular reference.", "WebDAV (RFC 5842)"),
  S(510, "Not Extended", "5xx", "Obsolete: further extensions are required.", "Defined for the HTTP Extension Framework, which is no longer used.", undefined, "RFC 2774 (obsolete)"),
  S(511, "Network Authentication Required", "5xx", "You must sign in to the network first.", "Sent by captive portals, such as hotel or airport Wi-Fi, to make you accept terms or log in before you get internet access.", "Open a web page and complete the network's sign-in step.", "RFC 6585"),

  S(499, "Client Closed Request", "unofficial", "The client closed the connection before the server replied.", "An nginx-specific code logged when a visitor gives up or a client times out while the server is still working. It is not sent to the client.", "Look for slow responses; the client's timeout may be shorter than your server's processing time.", "nginx"),
  S(520, "Web Server Returned an Unknown Error", "unofficial", "Cloudflare received something unexpected from the origin.", "A Cloudflare code used when the origin returns an empty, malformed or unexpected response.", "Check the origin server's logs for crashes or oversized headers.", "Cloudflare"),
  S(521, "Web Server Is Down", "unofficial", "Cloudflare could not connect to the origin.", "The origin server refused the connection, often because the web server is stopped or a firewall blocks Cloudflare.", "Confirm the origin is running and allow Cloudflare's IP ranges.", "Cloudflare"),
  S(522, "Connection Timed Out", "unofficial", "Cloudflare timed out connecting to the origin.", "The TCP handshake with the origin did not finish in time, often because of overload or a firewall.", "Check the origin's load, network path and firewall rules.", "Cloudflare"),
  S(523, "Origin Is Unreachable", "unofficial", "Cloudflare cannot reach the origin.", "Usually a routing or DNS problem between Cloudflare and the origin.", "Check the origin's DNS record and IP address in Cloudflare.", "Cloudflare"),
  S(524, "A Timeout Occurred", "unofficial", "The origin accepted the connection but took too long to respond.", "Cloudflare waited for a response and gave up, typically on long-running requests.", "Speed up the slow request or move long work to a background job.", "Cloudflare"),
  S(525, "SSL Handshake Failed", "unofficial", "Cloudflare could not complete a TLS handshake with the origin.", "Often a mismatch in supported TLS versions or ciphers on the origin.", "Check the origin's TLS configuration and certificate.", "Cloudflare"),
  S(526, "Invalid SSL Certificate", "unofficial", "Cloudflare could not validate the origin's certificate.", "The origin's certificate is expired, self-signed or for the wrong host while Full (strict) mode is on.", "Install a valid certificate on the origin, or use a Cloudflare Origin CA certificate.", "Cloudflare"),
];

export function findStatus(code: number): HttpStatus | undefined {
  return HTTP_STATUS_CODES.find((s) => s.code === code);
}

/** Case-insensitive search over code, name, summary and detail. */
export function searchStatuses(query: string, group: StatusGroup | "all" = "all"): HttpStatus[] {
  const q = query.trim().toLowerCase();
  return HTTP_STATUS_CODES.filter((s) => {
    if (group !== "all" && s.group !== group) return false;
    if (q === "") return true;
    // A number is a code lookup, so "404" should not also match prose that mentions 404.
    if (/^\d+$/.test(q)) return String(s.code).startsWith(q);
    return `${s.name} ${s.summary} ${s.detail} ${s.fix ?? ""}`.toLowerCase().includes(q);
  });
}
