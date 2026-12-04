const MongoDB = require("./app/utils/mongodb.util");

let server;
let shutdown;

async function startServer() {
    const config = require("./app/config");
    config.validateJwt();
    const app = require("./app");

    await MongoDB.connect(config.db.uri, config.db.name);
    if (shutdown) return;

    const port = config.app.port;
    await new Promise((resolve, reject) => {
        server = app.listen(port, (error) => {
            if (error) return reject(error);
            resolve();
        });
    });
    console.log(`Backend đang lắng nghe trên cổng ${port}.`);
}

async function closeResources() {
    try {
        await startup.catch(() => {});
        if (server?.listening) {
            await new Promise((resolve, reject) => {
                server.close((error) => {
                    if (error) return reject(error);
                    resolve();
                });
            });
        }
    } finally {
        await MongoDB.close();
    }
}

function stopServer() {
    shutdown ??= closeResources().catch(() => {
        console.error("Không thể đóng tài nguyên của Backend.");
        process.exitCode = 1;
    });
    return shutdown;
}

process.once("SIGINT", stopServer);
process.once("SIGTERM", stopServer);

const startup = startServer();
startup.catch((error) => {
    const message = error.code === "EADDRINUSE"
        ? `Cổng ${error.port} đang được sử dụng. Kiểm tra tiến trình trên cổng này hoặc đổi PORT trong .env.`
        : error.message;
    console.error(`Khởi động Backend thất bại. ${message}`);
    process.exitCode = 1;
    return stopServer();
});
