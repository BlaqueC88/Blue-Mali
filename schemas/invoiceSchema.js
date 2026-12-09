import Schema from "../core/schema.js";

const InvoiceSchema = new Schema({
  userId: {
    required: true,
    type: "string"
  },
  clientId: {
    required: true,
    type: "string"
  },
  invoiceNumber: {
    required: true,
    type: "string"
  },
  issueDate: {
    required: true,
    type: "string"
  },
  dueDate: {
    required: true,
    type: "string"
  },
  items: {
    required: true,
    type: "array"
  },
  subtotal: {
    required: true,
    type: "number"
  },
  taxRate: {
    required: true,
    type: "number"
  },
  total: {
    required: true,
    type: "number"
  },
  status: {
    required: true,
    type: "string"
  },
  notes: {
    required: false,
    type: "string"
  }
});

export default InvoiceSchema;