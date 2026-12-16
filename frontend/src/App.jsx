
import { useEffect, useState } from "react";
import axios from "axios";

const API_URL = "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_URL
});

function App() {
  const [page, setPage] = useState("home");
  const [role, setRole] = useState("user");

  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("user") || "null")
  );

  const [token, setToken] = useState(
    localStorage.getItem("token") || ""
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [usn, setUsn] = useState("");
  const [password, setPassword] = useState("");

  const [selectedFile, setSelectedFile] = useState(null);
  const [myResume, setMyResume] = useState(null);
  const [resumes, setResumes] = useState([]);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [summary, setSummary] = useState("");
  const [summaryId, setSummaryId] = useState("");

  // Set authorization token
  useEffect(() => {
    if (token) {
      api.defaults.headers.common.Authorization = `Bearer ${token}`;
    } else {
      delete api.defaults.headers.common.Authorization;
    }
  }, [token]);

  // Load dashboard data
  useEffect(() => {
    if (!token || !user) return;

    if (user.role === "admin") {
      loadAllResumes();
    } else {
      loadMyResume();
    }
  }, [token, user]);

  // Student: Load own resume
  const loadMyResume = async () => {
    try {
      const response = await api.get("/resume/my");

      const resume = response.data.resume || null;

      setMyResume(resume);

      return resume;
    } catch (error) {
      setMyResume(null);

      setMessage(
        error.response?.data?.message || "Unable to load resume"
      );

      return null;
    }
  };

  // Admin: Load all student resumes
  const loadAllResumes = async () => {
    try {
      const response = await api.get("/resume/all");

      setResumes(response.data.resumes || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Unable to load student resumes"
      );
    }
  };

  // Login
  const handleLogin = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const response = await api.post("/auth/login", {
        email,
        password,
        role
      });

      localStorage.setItem("token", response.data.token);
      localStorage.setItem(
        "user",
        JSON.stringify(response.data.user)
      );

      setToken(response.data.token);
      setUser(response.data.user);

      setMessage("Login successful!");
      setPage("dashboard");
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  // Student Registration
  const handleRegister = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const response = await api.post("/auth/register", {
        name,
        email,
        usn,
        password
      });

      localStorage.setItem("token", response.data.token);
      localStorage.setItem(
        "user",
        JSON.stringify(response.data.user)
      );

      setToken(response.data.token);
      setUser(response.data.user);

      setMessage("Registration successful!");
      setPage("dashboard");
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Registration failed"
      );
    } finally {
      setLoading(false);
    }
  };

  // Student: Upload resume and automatically evaluate
  const handleUpload = async (e) => {
    e.preventDefault();

    if (!selectedFile) {
      setMessage("Please select a PDF file.");
      return;
    }

    if (selectedFile.type !== "application/pdf") {
      setMessage("Only PDF files are allowed.");
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setMessage("PDF file must be 5 MB or smaller.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", selectedFile);

    setLoading(true);
    setMessage("Uploading resume...");

    try {
      await api.post("/resume/upload", formData);

      setSelectedFile(null);

      const fileInput = document.getElementById("resumeFile");

      if (fileInput) {
        fileInput.value = "";
      }

      const uploadedResume = await loadMyResume();

      if (!uploadedResume?._id) {
        setMessage(
          "Resume uploaded, but resume details could not be loaded."
        );
        return;
      }

      setMessage(
        "Resume uploaded. Gemini AI evaluation started. Please wait..."
      );

      await api.post(
        `/resume/evaluate/${uploadedResume._id}`
      );

      await loadMyResume();

      setMessage(
        "Resume uploaded and Gemini AI evaluation completed successfully!"
      );
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Resume upload or AI evaluation failed"
      );
    } finally {
      setLoading(false);
    }
  };

  // Student: Evaluate an already uploaded resume
  const handleEvaluate = async (id) => {
    if (!id) return;

    setLoading(true);

    setMessage("Gemini AI is evaluating your resume...");

    try {
      await api.post(`/resume/evaluate/${id}`);

      await loadMyResume();

      setMessage("AI Resume Evaluation completed successfully!");
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "AI evaluation failed"
      );
    } finally {
      setLoading(false);
    }
  };

  // Download resume
  const handleDownload = async (id) => {
    try {
      const response = await api.get(
        `/resume/download/${id}`,
        {
          responseType: "blob"
        }
      );

      const url = window.URL.createObjectURL(
        new Blob([response.data], {
          type: "application/pdf"
        })
      );

      const link = document.createElement("a");

      link.href = url;
      link.download = "Resume.pdf";

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Resume download failed."
      );
    }
  };

  // Admin: Generate AI summary
  const handleSummary = async (id) => {
    setLoading(true);
    setSummary("");
    setSummaryId(id);
    setMessage("");

    try {
      const response = await api.post(
        `/resume/summary/${id}`
      );

      setSummary(response.data.summary);
      setMessage(response.data.message);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "AI summary failed"
      );
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setToken("");
    setUser(null);

    setMyResume(null);
    setResumes([]);

    setSummary("");
    setSummaryId("");

    setMessage("");
    setPage("home");
  };

  // Student Evaluation Report
  const StudentEvaluation = ({ resume }) => {
    if (
      !resume ||
      resume.overallRating === null ||
      resume.overallRating === undefined
    ) {
      return (
        <section className="panel">
          <h2>Gemini AI Resume Evaluation</h2>

          <p>
            Your resume has not been evaluated yet.
          </p>

          <button
            onClick={() => handleEvaluate(resume._id)}
            disabled={loading}
          >
            {loading
              ? "Evaluating..."
              : "Generate AI Rating"}
          </button>
        </section>
      );
    }

    return (
      <section className="panel">
        <h2>Gemini AI Resume Evaluation</h2>

        <div className="rating-card">
          <h1>
            {resume.overallRating}/100
          </h1>

          <h3>Overall Resume Rating</h3>

          <p>
            Grade: <strong>{resume.grade || "N/A"}</strong>
          </p>
        </div>

        <h3>Category-wise Ratings</h3>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Rating</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td>Technical Skills</td>
                <td>{resume.technicalSkillsRating}/100</td>
              </tr>

              <tr>
                <td>Education</td>
                <td>{resume.educationRating}/100</td>
              </tr>

              <tr>
                <td>Projects</td>
                <td>{resume.projectsRating}/100</td>
              </tr>

              <tr>
                <td>Work Experience</td>
                <td>{resume.experienceRating}/100</td>
              </tr>

              <tr>
                <td>Presentation</td>
                <td>{resume.presentationRating}/100</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>Candidate Overview</h3>
        <p>{resume.candidateOverview || "Not available"}</p>

        <h3>Technical Skills</h3>
        <ul>
          {resume.technicalSkills?.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>

        <h3>Strengths</h3>
        <ul>
          {resume.strengths?.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>

        <h3>Weaknesses</h3>
        <ul>
          {resume.weaknesses?.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>

        <h3>Missing Skills</h3>
        <ul>
          {resume.missingSkills?.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>

        <h3>Improvement Suggestions</h3>
        <ul>
          {resume.improvementSuggestions?.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>

        <h3>Detailed Explanation</h3>
        <p>{resume.detailedExplanation || "Not available"}</p>

        {resume.evaluatedAt && (
          <p className="hint">
            Evaluated on:{" "}
            {new Date(resume.evaluatedAt).toLocaleString()}
          </p>
        )}

        <button
          onClick={() => handleEvaluate(resume._id)}
          disabled={loading}
        >
          {loading ? "Evaluating..." : "Re-evaluate Resume"}
        </button>
      </section>
    );
  };

  // Dashboard
  if (token && user) {
    return (
      <div className="app-container">
        <header className="top-header">
          <div>
            <h2>AI Resume Builder</h2>
            <p>Welcome, {user.name}</p>
          </div>

          <button
            className="logout-btn"
            onClick={handleLogout}
          >
            Logout
          </button>
        </header>

        <main className="dashboard">
          {message && (
            <div className="message">
              {message}
            </div>
          )}

          {user.role === "user" ? (
            <>
              <h1>Student Dashboard</h1>

              <p className="subtitle">
                Upload and manage your resume.
              </p>

              <section className="panel">
                <h2>Upload Resume</h2>

                <form onSubmit={handleUpload}>
                  <input
                    id="resumeFile"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) =>
                      setSelectedFile(e.target.files[0])
                    }
                  />

                  <button
                    type="submit"
                    disabled={loading}
                  >
                    {loading
                      ? "Please wait..."
                      : "Upload Resume"}
                  </button>
                </form>

                <p className="hint">
                  PDF only. Maximum size: 5 MB.
                </p>
              </section>

              <section className="panel">
                <h2>My Resume</h2>

                {myResume ? (
                  <div className="resume-details">
                    <p>
                      <strong>File:</strong>{" "}
                      {myResume.originalName}
                    </p>

                    <p>
                      <strong>Uploaded:</strong>{" "}
                      {myResume.uploadedAt
                        ? new Date(
                            myResume.uploadedAt
                          ).toLocaleDateString()
                        : "N/A"}
                    </p>

                    <button
                      onClick={() =>
                        handleDownload(myResume._id)
                      }
                    >
                      Download Resume
                    </button>
                  </div>
                ) : (
                  <p>No resume uploaded yet.</p>
                )}
              </section>

              {myResume && (
                <StudentEvaluation resume={myResume} />
              )}
            </>
          ) : (
            <>
              <h1>Admin Dashboard</h1>

              <p className="subtitle">
                View and manage student resumes and AI ratings.
              </p>

              <section className="panel">
                <h2>Student Resume Records</h2>

                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Sl. No.</th>
                        <th>Student Name</th>
                        <th>USN</th>
                        <th>Email</th>
                        <th>Resume</th>
                        <th>AI Rating</th>
                        <th>Grade</th>
                        <th>AI Summary</th>
                      </tr>
                    </thead>

                    <tbody>
                      {resumes.length > 0 ? (
                        resumes.map((resume, index) => (
                          <tr key={resume._id}>
                            <td>{index + 1}</td>

                            <td>
                              {resume.user?.name || "N/A"}
                            </td>

                            <td>
                              {resume.user?.usn || "N/A"}
                            </td>

                            <td>
                              {resume.user?.email || "N/A"}
                            </td>

                            <td>
                              <button
                                className="small-btn"
                                onClick={() =>
                                  handleDownload(resume._id)
                                }
                              >
                                Download
                              </button>
                            </td>

                            <td>
                              {resume.overallRating !== null &&
                              resume.overallRating !== undefined
                                ? `${resume.overallRating}/100`
                                : "Not evaluated"}
                            </td>

                            <td>
                              {resume.grade || "N/A"}
                            </td>

                            <td>
                              <button
                                className="small-btn"
                                onClick={() =>
                                  handleSummary(resume._id)
                                }
                                disabled={loading}
                              >
                                Generate Summary
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="8">
                            No student resumes available.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {summary && (
                <section className="panel">
                  <h2>AI Resume Summary</h2>

                  <p className="hint">
                    Resume ID: {summaryId}
                  </p>

                  <pre className="summary-text">
                    {summary}
                  </pre>
                </section>
              )}

              <button
                className="refresh-btn"
                onClick={loadAllResumes}
              >
                Refresh Student Records
              </button>
            </>
          )}
        </main>
      </div>
    );
  }

  // Home Page
  if (page === "home") {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1>AI Resume Builder</h1>

          <p className="subtitle">
            Smart Resume Management System
          </p>

          <div className="role-buttons">
            <button
              onClick={() => {
                setRole("user");
                setPage("login");
              }}
            >
              Student Entry
            </button>

            <button
              className="admin-entry"
              onClick={() => {
                setRole("admin");
                setPage("login");
              }}
            >
              Admin Entry
            </button>
          </div>

          <p className="hint">
            Select your entry type to continue.
          </p>
        </div>
      </div>
    );
  }

  // Login Page
  if (page === "login") {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1>
            {role === "admin"
              ? "Admin Login"
              : "Student Login"}
          </h1>

          <p className="subtitle">
            Enter your login details.
          </p>

          {message && (
            <div className="message">
              {message}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <label>Email</label>

            <input
              type="email"
              placeholder="Enter email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              required
            />

            <label>Password</label>

            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
            />

            <button
              type="submit"
              disabled={loading}
            >
              {loading ? "Please wait..." : "Login"}
            </button>
          </form>

          {role === "user" && (
            <p className="switch-text">
              New student?{" "}
              <span
                onClick={() => {
                  setMessage("");
                  setPage("register");
                }}
              >
                Register here
              </span>
            </p>
          )}

          <p className="switch-text">
            <span
              onClick={() => {
                setMessage("");
                setPage("home");
              }}
            >
              Back
            </span>
          </p>
        </div>
      </div>
    );
  }

  // Registration Page
  if (page === "register") {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1>Student Registration</h1>

          <p className="subtitle">
            Create your student account.
          </p>

          {message && (
            <div className="message">
              {message}
            </div>
          )}

          <form onSubmit={handleRegister}>
            <label>Full Name</label>

            <input
              type="text"
              placeholder="Enter full name"
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
              required
            />

            <label>Email</label>

            <input
              type="email"
              placeholder="Enter email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              required
            />

            <label>USN</label>

            <input
              type="text"
              placeholder="Enter USN"
              value={usn}
              onChange={(e) =>
                setUsn(e.target.value)
              }
              required
            />

            <label>Password</label>

            <input
              type="password"
              placeholder="Create password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
            />

            <button
              type="submit"
              disabled={loading}
            >
              {loading ? "Registering..." : "Register"}
            </button>
          </form>

          <p className="switch-text">
            Already registered?{" "}
            <span
              onClick={() => {
                setMessage("");
                setPage("login");
              }}
            >
              Login here
            </span>
          </p>

          <p className="switch-text">
            <span
              onClick={() => {
                setMessage("");
                setPage("home");
              }}
            >
              Back
            </span>
          </p>
        </div>
      </div>
    );
  }

  return null;
}

export default App;
