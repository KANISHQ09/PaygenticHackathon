const fs = require('fs');
const path = require('path');
const https = require('https');

// Config
const CONFIG_PATH = path.join(process.env.HOME || process.env.USERPROFILE, '.config', 'locus', 'credentials.json');
const creds = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, ''));


const BUILD_API_BASE = "https://beta-api.buildwithlocus.com/v1";

async function request(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Paygentic-Deployer'
            }
        };

        if (token) options.headers['Authorization'] = `Bearer ${token}`;

        const req = https.request(`${BUILD_API_BASE}${path}`, options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
              if (res.statusCode >= 200 && res.statusCode < 300) {
                resolve(data ? JSON.parse(data) : {});
              } else {
                reject(new Error(`API Error: ${res.statusCode} - ${data}`));
              }
            });
        });

        req.on('error', (e) => reject(e));
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function deployPaygentic() {
    console.log("🚀 Starting Paygentic deployment to Locus Build...");

    // 1. Get JWT Token
    console.log("Authenticating...");
    const authRes = await request('POST', '/auth/exchange', { apiKey: creds.api_key });
    const token = authRes.token;
    console.log("✅ Authenticated with Locus Build");

    // 2. Create Project
    console.log("Creating project...");
    const project = await request('POST', '/projects', { 
        name: "paygentic-agent", 
        description: "Locus API integrated dashboard" 
    }, token);
    const projectId = project.id || project.projects?.[0]?.id || project.project?.id;
    console.log(`✅ Project ready: ${projectId}`);

    // 3. Create Environment
    const env = await request('POST', `/projects/${projectId}/environments`, {
        name: "production",
        type: "production"
    }, token);
    const envId = env.id;
    console.log(`✅ Environment ready: ${envId}`);


    // 4. Provision Addons (Postgres & Redis) - SKIPPED DUE TO PLATFORM ERROR
    console.log("⚠️ Skipping Addon provisioning due to platform IAM issue...");
    /*
    const pgAddon = await request('POST', `/addons`, {
        projectId: projectId,
        environmentId: envId,
        name: "db",
        type: "postgres",
        plan: "hobby"
    }, token);
    
    const redisAddon = await request('POST', `/addons`, {
        projectId: projectId,
        environmentId: envId,
        name: "cache",
        type: "redis",
        plan: "hobby"
    }, token);
    console.log(`✅ Addons requested: ${pgAddon.id}, ${redisAddon.id}`);
    */

    // 5. Create Service
    const serviceName = `paygentic-web-${Math.floor(Date.now()/1000)}`;
    const service = await request('POST', '/services', {
        projectId,
        environmentId: envId,
        name: serviceName,
        source: {
            type: "github", // Assuming source push later or placeholder
            context: "./",
            dockerfilePath: "Dockerfile"
        },
        runtime: {
            port: 8080,
            cpu: 512,
            memory: 1024
        }
    }, token);

    const serviceId = service.id;
    console.log(`✅ Service created: ${serviceId}. Live URL: ${service.url || "Deploying..."}`);

    // 6. Inject Variables - (Only non-addon ones)
    console.log("Injecting variables...");
    await request('PUT', `/variables/service/${serviceId}`, {
        variables: {
            LOCUS_API_KEY: creds.api_key,
            MOCK_LOCUS: "true",  // Ensure mock mode in cloud if DB is missing
            REDIS_MOCK: "true"
        }
    }, token);

    // 7. Trigger Deployment
    const deploy = await request('POST', '/deployments', { serviceId }, token);
    console.log(`🚀 Deployment triggered! ID: ${deploy.id}`);
    
    return {
        url: `https://${serviceName}.buildwithlocus.com`, // Locus usually follows this pattern
        deploymentId: deploy.id
    };

}

if (require.main === module) {
    deployPaygentic().then(res => console.log(`\n✨ Site will be live at: ${res.url}`)).catch(e => console.error("Error:", e.message));
}
