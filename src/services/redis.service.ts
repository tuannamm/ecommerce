import { randomUUID } from 'node:crypto';
import { ClientSession } from 'mongoose';
import { createClient } from 'redis';
import { reservationInventory } from '../models';

const RETRY_TIMES = 10;
const RETRY_DELAY = 50; // ms
const EXPIRE_TIME = 3000; // ms, frees the lock even if its owner crashed

// no REDIS_URL: redis://localhost:6379
const redisClient = createClient({ url: process.env.REDIS_URL });
// without a listener, a lost connection would crash the server
redisClient.on('error', (error) => console.error('Redis error:', error));

interface Lock {
    key: string;
    token: string;
}

export class RedisService {
    // locks the product and reserves its stock; the caller releases the lock when done
    // null when the stock is too low, or the product is still locked after every retry
    static async acquireLock(
        productId: string,
        quantity: number,
        cartId: string,
        session?: ClientSession,
    ): Promise<Lock | null> {
        if (!redisClient.isOpen) await redisClient.connect();

        const key = `lock_v2023_${productId}`;
        const token = randomUUID();

        for (let i = 0; i < RETRY_TIMES; i++) {
            // sets the key and its expiry in one step: a crash in between would lock it forever
            const result = await redisClient.set(key, token, {
                condition: 'NX',
                expiration: { type: 'PX', value: EXPIRE_TIME },
            });
            if (result === 'OK') {
                const lock = { key, token };
                let reserved = false;
                try {
                    const { modifiedCount } = await reservationInventory({
                        productId,
                        quantity,
                        cartId,
                        session,
                    });
                    reserved = modifiedCount === 1;
                } finally {
                    // nothing reserved: do not keep others waiting until the lock expires
                    if (!reserved) await RedisService.releaseLock(lock);
                }
                return reserved ? lock : null;
            }
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
        }

        return null;
    }

    // deletes the lock only if it is still ours: it may have expired and been taken by someone else
    static async releaseLock({ key, token }: Lock) {
        return await redisClient.eval(
            `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0`,
            { keys: [key], arguments: [token] },
        );
    }
}
