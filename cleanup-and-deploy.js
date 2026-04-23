const fs = require('fs');
const path = require('path');
const https = require('https');

const CONFIG_PATH = path.join(process.env.HOME || process.env.USERPROFILE, '.config', 'locus', 'credentials.json');
const creds = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, ''));
const BUILD_API_BASE = "https://beta-api.buildwithlocus.com/v1";

async function request(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            method,
            headers: { 'Content-Type': 'application/json', 'User-Agent': 'Paygentic-Deployer' }
        };
        if (token) options.headers['Authorization'] = `Bearer ${token}`;
        const req = https.request(`${BUILD_API_BASE}${path}`, options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) resolve(data ? JSON.parse(data) : {});
                else reject(new Error(`API Error: ${res.statusCode} - ${data}`));
            });
        });
        req.on('error', (e) => reject(e));
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function run() {
    console.log("Authenticating...");
    const authRes = await request('POST', '/auth/exchange', { apiKey: creds.api_key });
    const token = authRes.token;

    console.log("Fetching projects...");
    const projects = await request('GET', '/projects', null, token);
    console.log("\nCurrent Projects:", JSON.stringify(projects, null, 2));

    const projectList = projects.projects || projects.items || projects || [];
    console.log(`\nFound ${projectList.length} projects.`);

    // Deleting up to 4 previous projects
    const toDelete = projectList.slice(0, Math.min(projectList.length, 4));
    for (const p of toDelete) {
        console.log(`Deleting project: ${p.id || p.name}...`);
        try {
            await request('DELETE', `/projects/${p.id}`, null, token);
            console.log(`✅ Deleted ${p.id}`);
        } catch (e) {
            console.error(`❌ Failed to delete ${p.id}: ${e.message}`);
        }
    }

    console.log("\n🚀 Starting Fresh Deployment...");
    // 1. Create Project
    const project = await request('POST', '/projects', { 
        name: "paygentic-final", 
        description: "Premium Locus Agent Dashboard" 
    }, token);
    const projectId = project.id || project.projects?.[0]?.id || project.project?.id;
    console.log(`✅ Project created: ${projectId}`);

    // 2. Create Environment
    const env = await request('POST', `/projects/${projectId}/environments`, {
        name: "production",
        type: "production"
    }, token);
    const envId = env.id;
    console.log(`✅ Environment created: ${envId}`);

    // 3. Create Service
    const serviceName = `paygentic-dashboard-${Math.floor(Date.now()/1000)}`;
    const service = await request('POST', '/services', {
        projectId,
        environmentId: envId,
        name: serviceName,
        source: {
            type: "source",
            context: "./",
            dockerfilePath: "Dockerfile"
        },
        runtime: { port: 8080, cpu: 512, memory: 1024 }
    }, token);

    const serviceId = service.id;
    console.log(`✅ Service ready: ${serviceId}`);

    // 4. Inject Vars
    await request('PUT', `/variables/service/${serviceId}`, {
        variables: {
            LOCUS_API_KEY: creds.api_key,
            MOCK_LOCUS: "true",
            REDIS_MOCK: "true"
        }
    }, token);

    // 5. Deploy
    const deploy = await request('POST', '/deployments', { serviceId }, token);
    console.log(`🚀 DEPLOYED! ID: ${deploy.id}`);
    console.log(`✨ URL: https://${serviceName}.buildwithlocus.com`);
}

run().catch(e => console.error("FATAL:", e.message));
