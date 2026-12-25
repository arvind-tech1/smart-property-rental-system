const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const bcrypt = require("bcrypt");
const passportLocalMongoose = require("passport-local-mongoose").default;

const BCRYPT_ROUNDS = 10;

const UserSchema = new Schema({
  fullName: {
    type: String,
    trim: true,
    default: "",
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  phone: {
    type: String,
    trim: true,
    default: "",
  },
  role: {
    type: String,
    enum: ["student", "owner", "admin"],
    default: "student",
  },
  city: {
    type: String,
    trim: true,
    default: "",
  },
  collegeName: {
    type: String,
    trim: true,
    default: "",
  },
  isVerified: {
    type: Boolean,
    default: false,
  },
  isReported: {
    type: Boolean,
    default: false,
  },
  isSuspended: {
    type: Boolean,
    default: false,
  },
  passwordHash: {
    type: String,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Keep passport-local-mongoose for username/session serialization & legacy PBKDF2 login compatibility
UserSchema.plugin(passportLocalMongoose);

UserSchema.methods.setPasswordBcrypt = async function (plainPassword) {
  this.passwordHash = await bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
};

UserSchema.methods.verifyPassword = async function (plainPassword) {
  if (this.passwordHash) {
    const ok = await bcrypt.compare(plainPassword, this.passwordHash);
    if (ok && /^\$2[aby]\$1[2-9]\$/.test(this.passwordHash)) {
      // Transparently re-hash higher-cost hashes down to BCRYPT_ROUNDS=10 in the background for fast logins on low-CPU hosts
      const userId = this._id;
      const UserModel = this.constructor;
      setImmediate(async () => {
        try {
          const fasterHash = await bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
          await UserModel.updateOne({ _id: userId }, { $set: { passwordHash: fasterHash } });
        } catch {
          // Non-critical optimization
        }
      });
    }
    return ok;
  }

  // Backward compatibility for existing accounts created before bcrypt migration
  if (typeof this.authenticate === "function") {
    const result = await new Promise((resolve, reject) => {
      this.authenticate(plainPassword, (err, user) => {
        if (err) return reject(err);
        resolve(Boolean(user));
      });
    });

    if (result) {
      // Transparently upgrade legacy account to bcrypt hash on successful login
      this.passwordHash = await bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
      await this.save();
    }
    return result;
  }

  return false;
};

module.exports = mongoose.model("User", UserSchema);
