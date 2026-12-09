import Schema from "../core/schema.js";

const UserSchema = new Schema({
  name: {
    type: "string",
    required: true,
    trim: true
  },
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

export default UserSchema;