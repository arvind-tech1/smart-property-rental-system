const Joi = require("joi");

module.exports.listingSchema = Joi.object({
    listing: Joi.object({
        title: Joi.string().required(),
        description: Joi.string().required(),
       location: Joi.string().required(),
       country: Joi.string().required(),
        price: Joi.number().required().min(0),
        // allow image to be either a simple string URL (legacy) or an object { url, filename }
        image: Joi.alternatives().try(
            Joi.string().allow("", null),
            Joi.object({
                url: Joi.string().uri().allow("", null),
                filename: Joi.string().allow("", null)
            })
        ),
        geometry: Joi.object({
            type: Joi.string().valid('Point').default('Point'),
            coordinates: Joi.array().items(Joi.number()).length(2).required()
        }).required(),
        category: Joi.string().valid('Rooms', 'Iconic Cities', 'Top Rated', 'Pet Friendly').allow('', null).optional(),
        stayType: Joi.string().valid('Room', 'PG', 'Hostel', 'Flat / Apartment').allow('', null).optional(),
        nearbyCollege: Joi.string().allow('', null).optional(),
        genderPreference: Joi.string().valid('Any', 'Boys', 'Girls', 'Co-ed').allow('', null).optional(),
        amenities: Joi.alternatives().try(
            Joi.array().items(Joi.string()),
            Joi.string().allow('', null)
        ).optional(),
        contactPhone: Joi.string().trim().max(25).allow('', null).optional(),
        contactEmail: Joi.string().trim().email({ tlds: { allow: false } }).allow('', null).optional()
    }).required(),
});

module.exports.reviewSchema = Joi.object({
    review: Joi.object({
        rating: Joi.number().required().min(1).max(5),
        comment: Joi.string().required()
    }).required(),
});

module.exports.bookingSchema = Joi.object({
    booking: Joi.object({
        requestType: Joi.string().valid('Book Stay', 'Schedule Visit').default('Book Stay'),
        moveInDate: Joi.date().required(),
        durationMonths: Joi.number().integer().min(1).max(36).default(1),
        phone: Joi.string().trim().min(7).max(20).required(),
        message: Joi.string().trim().max(500).allow('', null).optional()
    }).required(),
});

module.exports.signupSchema = Joi.object({
    role: Joi.string().valid('student', 'owner').required(),
    fullName: Joi.string().trim().min(2).max(80).required(),
    username: Joi.string().trim().min(3).max(40).required(),
    email: Joi.string().trim().email({ tlds: { allow: false } }).required(),
    phone: Joi.string().trim().min(7).max(20).required(),
    password: Joi.string().min(6).max(128).required(),
    city: Joi.string().trim().min(2).max(60).required(),
    collegeName: Joi.string().trim().max(120).allow('', null).optional()
});

module.exports.studentProfileSchema = Joi.object({
    fullName: Joi.string().trim().min(2).max(80).required(),
    phone: Joi.string().trim().min(7).max(20).required(),
    city: Joi.string().trim().min(2).max(60).required(),
    collegeName: Joi.string().trim().max(120).allow('', null).optional()
});

module.exports.ownerProfileSchema = Joi.object({
    fullName: Joi.string().trim().min(2).max(80).required(),
    phone: Joi.string().trim().min(7).max(20).required(),
    city: Joi.string().trim().min(2).max(60).required()
});

