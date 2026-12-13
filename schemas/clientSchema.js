import Schema from "../core/schema.js";

const ClientSchema = new Schema({
  userId: {
    required: true,
    type: "string",
    trim: true
  },

  clientNumber: {
    required: true,
    type: "string",
    trim: true
  },

  name: {
    required: true,
    type: "string",
    minLength: 2,
    maxLength: 100,
    trim: true
  },

  email: {
    required: true,
    type: "string",
    maxLength: 150,
    trim: true
  },

  phone: {
    required: false,
    type: "string",
    maxLength: 30,
    trim: true
  },

  company: {
    required: false,
    type: "string",
    maxLength: 150,
    trim: true
  },

  vatNumber: {
    required: false,
    type: "string",
    maxLength: 20,
    trim: true
  },

  address: {
    required: false,
    type: "string",
    maxLength: 300,
    trim: true
  },

  notes: {
    required: false,
    type: "string",
    maxLength: 1000,
    trim: true
  }
});

export default ClientSchema;