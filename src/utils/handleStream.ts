import { EventEmitter } from "events";
import type { StreamEvent } from "@langchain/core/tracers/log_stream";


const handleStream = async (
  stream: AsyncGenerator<StreamEvent, any, unknown>,
  emitter: EventEmitter
) => {


  try {

    for await (const event of stream) {


      if(
        event.event === "on_chain_stream"
      ){

        const chunk =
          event.data.chunk;


        const text =
          typeof chunk === "string"
          ?
          chunk
          :
          chunk?.content ?? "";


        if(text){

          emitter.emit(
            "data",
            {
              type:"response",
              data:text
            }
          );

        }

      }



      if(
        event.event === "on_chain_end" &&
        event.name === "FinalResponseGenerator"
      ){

        emitter.emit("end");

      }


    }


  }
  catch(error){

    emitter.emit(
      "error",
      error
    );

  }


};


export default handleStream;