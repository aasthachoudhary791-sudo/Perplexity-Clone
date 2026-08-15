import express from "express";
import cors from "cors";

import chatRouter from "./routes/chat.js";
import streamRouter from "./routes/chat-stream.js";


const app = express();


app.use(cors());

app.use(
    express.json()
);



app.use(
    "/chat",
    chatRouter
);



app.use(
    "/chat-stream",
    streamRouter
);



export default app;