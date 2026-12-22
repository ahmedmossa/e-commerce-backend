import mongoose from 'mongoose';

/**
 * Clears all collections in the connected test database between tests.
 */
export const clearDatabase = async () => {
  if (mongoose.connection.readyState !== 1) return;

  const collections = mongoose.connection.collections;
  const tasks = Object.keys(collections).map((name) =>
    collections[name].deleteMany({})
  );

  await Promise.all(tasks);
};