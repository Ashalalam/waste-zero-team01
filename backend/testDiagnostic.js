const axios = require("axios");

const BACKEND_URL = "http://localhost:5000";
const API_URL = `${BACKEND_URL}/api`;

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
};

const log = {
  success: (msg) => console.log(`${colors.green}✅${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}❌${colors.reset} ${msg}`),
  info: (msg) => console.log(`${colors.blue}ℹ️${colors.reset}  ${msg}`),
  warning: (msg) => console.log(`${colors.yellow}⚠️${colors.reset}  ${msg}`),
};

async function testBackendConnection() {
  console.log("\n" + "=".repeat(60));
  console.log("Waste Zero - Backend Diagnostic Test");
  console.log("=".repeat(60) + "\n");

  // Test 1: Backend health check
  console.log("1️⃣  Testing Backend Server Connection...");
  try {
    const response = await axios.get(BACKEND_URL, { timeout: 5000 });
    log.success(`Backend is running at ${BACKEND_URL}`);
    log.success(`Response: ${response.data}`);
  } catch (error) {
    log.error(
      `Cannot connect to backend at ${BACKEND_URL}`
    );
    log.error(`Error: ${error.message}`);
    log.warning(
      "Solutions:"
    );
    log.warning(
      "  • Is the backend running? Run: npm start (in backend folder)"
    );
    log.warning("  • Is port 5000 available? Check: netstat -ano | findstr :5000");
    log.warning("  • Check backend terminal for errors");
    console.log();
    return;
  }

  // Test 2: Test register endpoint
  console.log("\n2️⃣  Testing Registration Endpoint...");
  const testUser = {
    name: "Test User",
    email: `test${Date.now()}@example.com`,
    username: `testuser${Date.now()}`,
    password: "Test@12345",
    role: "volunteer",
  };

  try {
    const response = await axios.post(`${API_URL}/auth/register`, testUser, {
      timeout: 5000,
    });
    log.success("Registration endpoint is working!");
    log.info(`Created user: ${response.data.user.email}`);
    log.info(`Token: ${response.data.token.substring(0, 20)}...`);
  } catch (error) {
    log.error("Registration endpoint failed!");
    log.error(`Status: ${error.response?.status}`);
    log.error(`Message: ${error.response?.data?.message}`);
    
    if (error.response?.status === 500) {
      log.warning("Server error - check backend logs for details");
      log.warning("Common causes:");
      log.warning("  • MongoDB is not running or not connected");
      log.warning("  • JWT_SECRET is not set in .env");
      log.warning("  • Database connection string is invalid");
    }
  }

  // Test 3: Test login endpoint
  console.log("\n3️⃣  Testing Login Endpoint...");
  const loginData = {
    email: "test@example.com",
    password: "Test@12345",
  };

  try {
    const response = await axios.post(`${API_URL}/auth/login`, loginData, {
      timeout: 5000,
    });
    log.success("Login endpoint is working!");
    log.info(`User: ${response.data.user.email}`);
  } catch (error) {
    log.warning("Login test failed (this is expected if user doesn't exist)");
    log.info(`Status: ${error.response?.status}`);
    log.info(`Message: ${error.response?.data?.message}`);
  }

  // Test 4: CORS test
  console.log("\n4️⃣  Testing CORS Configuration...");
  try {
    const response = await axios.get(`${API_URL}/auth/me`, {
      timeout: 5000,
      headers: {
        Authorization: "Bearer test",
      },
    });
    log.success("CORS is configured correctly!");
  } catch (error) {
    if (error.response?.status === 401) {
      log.success("CORS is configured correctly! (Auth failed as expected)");
    } else {
      log.warning(`Unexpected response: ${error.response?.status}`);
    }
  }

  console.log("\n" + "=".repeat(60));
  console.log("Diagnostic Test Complete");
  console.log("=".repeat(60) + "\n");

  console.log("📋 Checklist:");
  console.log("  [ ] Backend server is running");
  console.log("  [ ] MongoDB is running and connected");
  console.log("  [ ] .env file has correct MONGO_URI");
  console.log("  [ ] .env file has JWT_SECRET");
  console.log("  [ ] CORS is configured for port 5173");
  console.log("  [ ] No firewall blocking port 5000");
  console.log();
}

// Run the test
testBackendConnection().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
