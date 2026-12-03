import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";

const handler = createStartHandler((context) => defaultStreamHandler(context));

export default { fetch: handler };
