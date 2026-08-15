import http from "http";
import { WebSocketServer } from "ws";

import app from "./app.js";
import { setupWebSocket } from "./src/websockets.js";


const server =
http.createServer(app);



setupWebSocket(server);



server.listen(
3000,
()=>{

console.log(
"🚀 Server running on http://localhost:3000"
);

});