const mongoose = require('mongoose');
const Schema = mongoose.Schema;
const passportLocalMongoose = require('passport-local-mongoose').default;

const UserSchema = new Schema({
    email: {
        type: String,
        required: true,
        unique: true
    },
    role: {
        type: String,
        enum: ['student', 'owner'],
        default: 'student'
    },
    phone: {
        type: String,
        trim: true
    }
});

UserSchema.plugin(passportLocalMongoose); // Adds username, hash and salt fields
  
module.exports = mongoose.model('User', UserSchema);