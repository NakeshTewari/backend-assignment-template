const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../app");
const Student = require("../models/Student");

const MONGO_URI = "mongodb://127.0.0.1:27017/waygood-test";

beforeAll(async () => {
  await mongoose.connect(MONGO_URI);
});

afterEach(async () => {
  await Student.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

describe("Auth API", () => {
  const testUser = {
    fullName: "Test User",
    email: "test@example.com",
    password: "Test1234!",
  };

  describe("POST /api/auth/register", () => {
    it("registers a new user and returns token", async () => {
      const res = await request(app).post("/api/auth/register").send(testUser);
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe(testUser.email);
    });

    it("returns 409 if email already exists", async () => {
      await request(app).post("/api/auth/register").send(testUser);
      const res = await request(app).post("/api/auth/register").send(testUser);
      expect(res.statusCode).toBe(409);
    });

    it("returns 400 if required fields are missing", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ email: "test@example.com" });
      expect(res.statusCode).toBe(400);
    });
  });

  describe("POST /api/auth/login", () => {
    it("logs in and returns token", async () => {
      await request(app).post("/api/auth/register").send(testUser);
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: testUser.email, password: testUser.password });
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
    });

    it("returns 401 for wrong password", async () => {
      await request(app).post("/api/auth/register").send(testUser);
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: testUser.email, password: "WrongPass!" });
      expect(res.statusCode).toBe(401);
    });
  });

  describe("GET /api/auth/me", () => {
    it("returns user profile with valid token", async () => {
      const registerRes = await request(app)
        .post("/api/auth/register")
        .send(testUser);

      const token = registerRes.body.token;

      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.email).toBe(testUser.email);
    });

    it("returns 401 if no token provided", async () => {
      const res = await request(app).get("/api/auth/me");
      expect(res.statusCode).toBe(401);
    });
  });
});