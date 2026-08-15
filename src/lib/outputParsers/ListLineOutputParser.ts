import { BaseOutputParser } from "@langchain/core/output_parsers";


type ListLineOutputParserArgs = {
  key: string;
};


class ListLineOutputParser extends BaseOutputParser<string[]> {

  key: string;


  constructor(
    fields: ListLineOutputParserArgs
  ) {

    super();

    this.key = fields.key;

  }



  lc_namespace = [
    "custom",
    "output_parsers"
  ];



  async parse(text: string): Promise<string[]> {

    const regex = new RegExp(
      `<${this.key}>(.*?)</${this.key}>`,
      "s"
    );

    const match = text.match(regex);

    if (!match || !match[1]) {
      return [];
    }

    return match[1]
      .split("\n")
      .map(
        line =>
          line
            .replace(/^[-*\d.)\s]+/, "")
            .trim()
      )
      .filter(
        line =>
          line.length > 0
      );
  }


  getFormatInstructions(): string {

    return `
Return your response in this format:

<${this.key}>
question 1
question 2
question 3
</${this.key}>
`;

  }

}


export default ListLineOutputParser;