const { MongoClient } = require('mongodb');
const { createClient } = require('redis');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = process.env.DB_NAME || 'assignment5';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

function getScreenName(tweet) {
  return tweet.user?.screen_name ?? tweet.screen_name ?? null;
}

function getUserName(tweet) {
  return tweet.user?.name ?? tweet.user_name ?? '';
}

function getTweetId(tweet) {
  return String(tweet.id_str ?? tweet.id ?? tweet._id);
}

function flattenTweet(tweet) {
  return {
    tweet_id: getTweetId(tweet),
    screen_name: getScreenName(tweet) ?? '',
    user_name: getUserName(tweet),
    text: String(tweet.text ?? tweet.full_text ?? ''),
    created_at: String(tweet.created_at ?? ''),
    favorite_count: String(tweet.favorite_count ?? tweet.favorites ?? 0),
    retweet_count: String(tweet.retweet_count ?? 0),
    lang: String(tweet.lang ?? '')
  };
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

    const existingTweetLists = await redis.keys('tweets:*');
    if (existingTweetLists.length > 0) {
      await redis.del(existingTweetLists);
    }

    const existingTweetHashes = await redis.keys('tweet:*');
    if (existingTweetHashes.length > 0) {
      await redis.del(existingTweetHashes);
    }

    const cursor = tweets.find({});

    for await (const tweet of cursor) {
      const screenName = getScreenName(tweet);
      if (!screenName) continue;

      const tweetId = getTweetId(tweet);
      const listKey = `tweets:${screenName}`;
      const hashKey = `tweet:${tweetId}`;

      await redis.rPush(listKey, tweetId);
      await redis.hSet(hashKey, flattenTweet(tweet));
    }

    console.log('Created Redis lists by user and hashes by tweet id.');
    console.log('Example usage:');
    console.log('  LRANGE tweets:duto_guerra 0 -1');
    console.log('  HGETALL tweet:123');
  } catch (error) {
    console.error('Query 5 failed:', error);
  } finally {
    await mongo.close();
    await redis.quit();
  }
}

main();