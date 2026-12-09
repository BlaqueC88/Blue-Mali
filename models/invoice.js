import InvoiceSchema from "../schemas/invoiceSchema.js";
import Sanitizer from "../core/sanitizer.js";
import Validator from "../core/validator.js";

class Invoice {

  static process(data) {

    const sanitized = Sanitizer.sanitize(
      data,
      InvoiceSchema.rules
    );

    const validation = Validator.validate(
      sanitized,
      InvoiceSchema
    );

    return {
      data: sanitized,
      ...validation
    };
  }


  static calculateTotals(items, taxRate = 0) {

    const subtotal = items.reduce(
      (total, item) => {
        return total + (
          item.quantity * item.price
        );
      },
      0
    );

    const tax =
      subtotal * taxRate;

    const total =
      subtotal + tax;

    return {
      subtotal,
      tax,
      total
    };
  }


  static validateItems(items) {

    const errors = {};

    items.forEach((item, index) => {

      if (
        !item.description ||
        item.description.trim() === ""
      ) {

        errors[`items.${index}.description`] =
          "description is required";
      }


      if (
        typeof item.quantity !== "number" ||
        item.quantity <= 0
      ) {

        errors[`items.${index}.quantity`] =
          "quantity must be greater than 0";
      }


      if (
        typeof item.price !== "number" ||
        item.price < 0
      ) {

        errors[`items.${index}.price`] =
          "price must be a number greater than or equal to 0";
      }

    });

    return errors;
  }


  static async prepare(data) {

    /*
     * Calculate totals before validation.
     *
     * subtotal and total are required by
     * InvoiceSchema, so they must exist before
     * Validator.validate() runs.
     */

    const totals =
      this.calculateTotals(
        data.items,
        data.taxRate
      );


    const dataWithTotals = {
      ...data,
      ...totals
    };


    /*
     * Sanitize and validate the complete invoice.
     */

    const result =
      this.process(dataWithTotals);


    if (!result.valid) {
      return result;
    }


    /*
     * Validate individual invoice items.
     */

    const itemErrors =
      this.validateItems(
        result.data.items
      );


    if (
      Object.keys(itemErrors).length > 0
    ) {

      return {
        valid: false,
        errors: itemErrors,
        data: result.data
      };
    }


    /*
     * Return the validated invoice.
     *
     * Totals have already been calculated
     * before schema validation.
     */

    return {
      valid: true,
      errors: {},
      data: result.data
    };
  }
}

export default Invoice;