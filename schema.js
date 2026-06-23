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
        category: Joi.string().valid('', 'Rooms', 'Iconic Cities', 'Top Rated', 'Pet Friendly').allow('')
    }).required(),
});

module.exports.reviewSchema = Joi.object({
    review: Joi.object({
        rating: Joi.number().required().min(1).max(5),
        comment: Joi.string().required()
    }).required(),
});

