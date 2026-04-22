const request = require("supertest");
const mongoose = require("mongoose");

const app = require("../app");
const Student = require("../models/Student");
const University = require("../models/University");
const Program = require("../models/Program");
const Application = require("../models/Application");

const MONGO_URI = "mongodb://127.0.0.1:27017/waygood-test";

let token;
let studentId;
let programId;
let universityId;

beforeAll(async () => {
  await mongoose.connect(MONGO_URI);

  const registerResponse = await request(app)
    .post("/api/auth/register")
    .send({
      fullName: "App Tester",
      email: "app@test.com",
      password: "Test1234!",
    });

  token = registerResponse.body.token;
  studentId = registerResponse.body.user.id;

  const university = await University.create({
    name: "Test University",
    country: "Canada",
    city: "Toronto",
    partnerType: "direct",
  });

  universityId = university._id;

  const program = await Program.create({
    university: universityId,
    universityName: "Test University",
    country: "Canada",
    city: "Toronto",
    title: "MSc Computer Science",
    field: "Computer Science",
    degreeLevel: "master",
    tuitionFeeUsd: 20000,
    intakes: ["September", "January"],
    minimumIelts: 6.5,
  });

  programId = program._id;
});

afterEach(async () => {
  await Application.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

describe("Application API", () => {
  describe("POST /api/applications", () => {
    it("creates a new application successfully", async () => {
      const response = await request(app)
        .post("/api/applications")
        .send({
          studentId,
          programId,
          intake: "September",
        });

      expect(response.statusCode).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("draft");
      expect(response.body.data.timeline).toHaveLength(1);
    });

    it("rejects duplicate applications for same program and intake", async () => {
      await request(app)
        .post("/api/applications")
        .send({ studentId, programId, intake: "September" });

      const response = await request(app)
        .post("/api/applications")
        .send({ studentId, programId, intake: "September" });

      expect(response.statusCode).toBe(409);
    });

    it("returns 400 when required fields are missing", async () => {
      const response = await request(app)
        .post("/api/applications")
        .send({ studentId });

      expect(response.statusCode).toBe(400);
    });
  });

  describe("PATCH /api/applications/:id/status", () => {
    it("updates status with a valid transition", async () => {
      const createRes = await request(app)
        .post("/api/applications")
        .send({ studentId, programId, intake: "September" });

      const appId = createRes.body.data._id;

      const response = await request(app)
        .patch(`/api/applications/${appId}/status`)
        .send({ status: "submitted", note: "Submitting application" });

      expect(response.statusCode).toBe(200);
      expect(response.body.data.status).toBe("submitted");
      expect(response.body.data.timeline).toHaveLength(2);
    });

    it("returns 400 for invalid status transition", async () => {
      const createRes = await request(app)
        .post("/api/applications")
        .send({ studentId, programId, intake: "September" });

      const appId = createRes.body.data._id;

      const response = await request(app)
        .patch(`/api/applications/${appId}/status`)
        .send({ status: "enrolled" });

      expect(response.statusCode).toBe(400);
    });
  });
});