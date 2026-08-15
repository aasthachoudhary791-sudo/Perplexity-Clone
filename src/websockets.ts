import { WebSocketServer } from "ws";
import type { Server } from "http";

import { agents } from "./index.js";


export function setupWebSocket(server: Server) {


  const wss = new WebSocketServer({
    server,
  });



  wss.on(
    "connection",
    (ws)=>{


      console.log(
        "WebSocket client connected"
      );



      ws.on(
        "message",
        async(data)=>{


          try{


            const request =
              JSON.parse(
                data.toString()
              );



            const {
              focus,
              message,
              history=[]
            } = request;



            const agent =
              agents[
                focus as keyof typeof agents
              ];



            if(!agent){


              ws.send(
                JSON.stringify({

                  type:"error",

                  data:
                  `Agent ${focus} not found`

                })
              );


              return;

            }



            console.log(
              "Running agent:",
              focus
            );



            const result =
              agent.handler(
                message,
                history
              );



            // Streaming agents
            if(
              agent.type==="stream"
            ){


              const emitter:any =
                result;



              emitter.on(
                "data",
                (event:any)=>{


                  ws.send(
                    typeof event==="string"
                    ? event
                    : JSON.stringify(event)
                  );


                }
              );



              emitter.on(
                "error",
                (error:any)=>{


                  ws.send(
                    JSON.stringify({

                      type:"error",

                      data:String(error)

                    })
                  );


                }
              );



              emitter.on(
                "end",
                ()=>{


                  ws.send(
                    JSON.stringify({

                      type:"end"

                    })
                  );


                  console.log(
                    "Completed:",
                    focus
                  );


                }
              );


            }


            // Normal agents
            else{


              const response =
                await result;



              ws.send(
                JSON.stringify({

                  type:"response",

                  data:response

                })
              );



              ws.send(
                JSON.stringify({

                  type:"end"

                })
              );


              console.log(
                "Completed:",
                focus
              );


            }



          }
          catch(error){


            console.error(
              "WebSocket error:",
              error
            );


            ws.send(
              JSON.stringify({

                type:"error",

                data:String(error)

              })
            );


          }


        }
      );



      ws.on(
        "close",
        ()=>{

          console.log(
            "WebSocket client disconnected"
          );

        }
      );


    }
  );


}