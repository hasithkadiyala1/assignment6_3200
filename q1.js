const { MongoClient } = require('mongodb');
const { createClient } = require('redis');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'assignment5';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

async function main() {
  const mongo = new MongoClient(MONGO_URI);
  const redis = createClient({ url: REDIS_URL });

  redis.on('error', (err) => console.error('Redis Client Error:', err));

  try {
    await mongo.connect();
    await redis.connect();

    const db = mongo.db(DB_NAME);
    const tweets = db.collection('tweets');

    await redis.set('tweetCount', 0);

    const cursor = tweets.find({}, { projection: { _id: 1 } });

    for await (const _tweet of cursor) {
      await redis.incr('tweetCount');
    }

    const totalTweets = await redis.get('tweetCount');
    console.log(`There were ${totalTweets} tweets`);
  } catch (error) {
    console.error('Query 1 failed:', error);
  } finally {
    await mongo.close();
    await redis.quit();
  }
}

main();