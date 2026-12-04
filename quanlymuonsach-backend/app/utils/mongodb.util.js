const { MongoClient, MongoNotConnectedError } = require("mongodb");

class MongoDB {
    static client;
    static database;
    static connecting;

    static async connect(uri, databaseName) {
        if (this.database) {
            return this.database;
        }

        if (this.connecting) {
            return this.connecting;
        }

        this.connecting = this.openConnection(uri, databaseName);
        try {
            return await this.connecting;
        } finally {
            this.connecting = undefined;
        }
    }

    static async openConnection(uri, databaseName) {
        let client;

        try {
            client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
            await client.connect();
            const database = client.db(databaseName);

            this.client = client;
            this.database = database;
            return database;
        } catch (error) {
            if (client) {
                await client.close().catch(() => {});
            }

            throw new Error("Không thể kết nối MongoDB.", { cause: error });
        }
    }

    static getDatabase() {
        if (!this.database) {
            throw new Error("MongoDB chưa được kết nối.");
        }

        return this.database;
    }

    static getClient() {
        if (!this.client) {
            throw new MongoNotConnectedError("MongoDB chưa được kết nối.");
        }
        return this.client;
    }

    static async close() {
        if (this.connecting) {
            await this.connecting.catch(() => {});
        }

        const client = this.client;
        this.client = undefined;
        this.database = undefined;
        await client?.close();
    }
}

module.exports = MongoDB;
