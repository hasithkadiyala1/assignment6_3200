const { MongoClient } = require('mongodb');
const { createClient } = require('redis');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'assignment5';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

function getFavoriteCount(tweet) {
  return Number(tweet.favorite_count ?? tweet.favorites ?? 0);
}

async function main() {
  const mongo = new MongoClient(MONGO_URI);
  const redis = createClient({ url: REDIS_URL });

  redis.on('error', (err) => console.error('Redis Client Error:', err));

  try {
    await mongo.connect();
    await redis.connect();

    const db = mongo.db(DB_NAME);
    const tweets = db.collection('tweets');

    await redis.set('favoritesSum', 0);

    const cursor = tweets.find({}, { projection: { favorite_count: 1, favorites: 1 } });

    for await (const tweet of cursor) {
      await redis.incrBy('favoritesSum', getFavoriteCount(tweet));
    }

    const favoritesSum = await redis.get('favoritesSum');
    console.log(`The total number of favorites is ${favoritesSum}`);
  } catch (error) {
    console.error('Query 2 failed:', error);
  } finally {
    await mongo.close();
    await redis.quit();
  }
}

main();