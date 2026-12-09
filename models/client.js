import ClientSchema from "../schemas/clientSchema.js";
import Sanitizer from "../core/sanitizer.js";
import Validator from "../core/validator.js";

class Client {

  static process(data) {

    const sanitized =
      Sanitizer.sanitize(
        data,
        ClientSchema.rules
      );

    const validation =
      Validator.validate(
        sanitized,
        ClientSchema
      );

    return {
      data: sanitized,
      ...validation
    };

  }


  static generateClientNumber(
    existingClients = []
  ) {

    const numbers =
      existingClients

        .map(
          client =>
            client.clientNumber
        )

        .filter(
          number =>
            typeof number === "string"
        )

        .map(number => {

          const match =
            number.match(/^CLT-(\d+)$/);

          return match
            ? Number(match[1])
            : 0;

        });


    const highestNumber =
      numbers.length > 0
        ? Math.max(...numbers)
        : 0;


    const nextNumber =
      highestNumber + 1;


    return `CLT-${String(nextNumber).padStart(3, "0")}`;

  }


  static prepare(
    data,
    existingClients = []
  ) {

    /*
     * Generate the client number
     * before validation.
     *
     * The user does not enter this
     * value in the form.
     */

    const preparedData = {
      ...data,

      clientNumber:
        data.clientNumber ||
        this.generateClientNumber(
          existingClients
        )
    };


    /*
     * Sanitize and validate the
     * complete client data.
     */

    const result =
      this.process(
        preparedData
      );


    if (!result.valid) {

      return result;

    }


    return {
      valid: true,

      errors: {},

      data: result.data

    };

  }

}


export default Client;