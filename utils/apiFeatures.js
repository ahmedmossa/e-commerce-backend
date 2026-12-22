const escapeRegex = (str = '') =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ALLOWED_FILTER_FIELDS = new Set([
  'category',
  'subcategory',
  'brand',
  'price',
  'discountPrice',
  'averageRating',
  'numReviews',
  'featured',
  'isActive',
  'tags',
  'user',
  'product',
  'rating',
]);

class ApiFeatures {
  constructor(mongooseQuery, queryString) {
    this.mongooseQuery = mongooseQuery;
    this.queryString = queryString || {};
  }

  filter() {
    const queryStringObj = { ...this.queryString };
    const excludesFields = ['page', 'sort', 'limit', 'fields', 'keyword'];
    excludesFields.forEach((field) => delete queryStringObj[field]);

    const parsedQuery = {};
    const bracketRegex = /^([a-zA-Z0-9_]+)\[(gte|gt|lte|lt)\]$/;

    for (const [key, value] of Object.entries(queryStringObj)) {
      const bracketMatch = key.match(bracketRegex);

      if (bracketMatch) {
        const [, fieldName, opKey] = bracketMatch;
        if (!ALLOWED_FILTER_FIELDS.has(fieldName)) continue;

        const numVal = Number(value);
        parsedQuery[fieldName] = {
          ...(parsedQuery[fieldName] || {}),
          [`$${opKey}`]: Number.isNaN(numVal) ? value : numVal,
        };
        continue;
      }

      if (!ALLOWED_FILTER_FIELDS.has(key)) continue;

      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const operatorObj = {};
        for (const [opKey, opVal] of Object.entries(value)) {
          if (['gte', 'gt', 'lte', 'lt'].includes(opKey)) {
            const numVal = Number(opVal);
            operatorObj[`$${opKey}`] = Number.isNaN(numVal) ? opVal : numVal;
          }
        }
        if (Object.keys(operatorObj).length > 0) {
          parsedQuery[key] = operatorObj;
        }
      } else if (typeof value !== 'object') {
        if (key === 'featured' || key === 'isActive') {
          if (value === 'true') parsedQuery[key] = true;
          else if (value === 'false') parsedQuery[key] = false;
          else parsedQuery[key] = value;
        } else {
          parsedQuery[key] = value;
        }
      }
    }

    this.mongooseQuery = this.mongooseQuery.find(parsedQuery);
    return this;
  }

  sort() {
    if (this.queryString.sort) {
      const sortBy = String(this.queryString.sort).split(',').join(' ');
      this.mongooseQuery = this.mongooseQuery.sort(sortBy);
    } else {
      this.mongooseQuery = this.mongooseQuery.sort('-createdAt');
    }
    return this;
  }

  limitFields() {
    if (this.queryString.fields) {
      const fields = String(this.queryString.fields).split(',').join(' ');
      this.mongooseQuery = this.mongooseQuery.select(fields);
    } else {
      this.mongooseQuery = this.mongooseQuery.select('-__v');
    }
    return this;
  }

  search(modelName) {
    if (this.queryString.keyword) {
      const safeKeyword = escapeRegex(this.queryString.keyword.trim());
      let query = {};

      if (modelName === 'Products') {
        query.$or = [
          { name: { $regex: safeKeyword, $options: 'i' } },
          { description: { $regex: safeKeyword, $options: 'i' } },
          { tags: { $regex: safeKeyword, $options: 'i' } },
        ];
      } else {
        query = { name: { $regex: safeKeyword, $options: 'i' } };
      }

      this.mongooseQuery = this.mongooseQuery.find(query);
    }
    return this;
  }

  paginate(countDocuments) {
    const page = Math.max(parseInt(this.queryString.page, 10) || 1, 1);
    const rawLimit = Math.max(parseInt(this.queryString.limit, 10) || 10, 1);
    const limit = Math.min(rawLimit, 100);
    const skip = (page - 1) * limit;
    const endIndex = page * limit;

    const pagination = {
      currentPage: page,
      limit,
      numberOfPages: Math.ceil(countDocuments / limit) || 1,
    };

    if (endIndex < countDocuments) {
      pagination.next = page + 1;
    }
    if (skip > 0) {
      pagination.prev = page - 1;
    }

    this.mongooseQuery = this.mongooseQuery.skip(skip).limit(limit);
    this.paginationResult = pagination;
    return this;
  }
}

export default ApiFeatures;