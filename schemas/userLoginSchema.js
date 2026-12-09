import Schema from "../core/schema.js";

const UserLoginSchema = new Schema({
  email: {
    type: "string",
    required: true,
    trim: true
  },

  password: {
    type: "string",
    required: true
  }
});

export default UserLoginSchema;