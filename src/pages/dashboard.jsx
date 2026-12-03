import { useEffect, useState } from "react";
import API from "../servies/api.js";

function Dashboard() {

    const [adminCount, setAdminCount] = useState(0);
    const [userCount, setUserCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {

        const fetchDashboard = async () => {

            try {

                const [adminResponse, userResponse] =
                    await Promise.all([
                        API.get("/admin"),
                        API.get("/users")
                    ]);

                setAdminCount(adminResponse.data.length);
                setUserCount(userResponse.data.length);

            }
            catch (error) {
                console.error("Dashboard error:", error);
                setError(
                    error.response?.status === 502 || error.response?.status === 504
                        ? "Backend unavailable. Check mongodb_creation/.env and restart the backend."
                        : "Unable to load dashboard data. Check that the backend is running."
                );
            }
            finally {
                setLoading(false);
            }
        };

        fetchDashboard();

    }, []);

    return (

        <div className="dashboard">

            <h1>Dashboard</h1>

            <p className="subtitle">
                Welcome to MongoManage
            </p>

            <div className="stats-container">

                <div className="stat-card admin-card">

                    <h3>Total Admins</h3>

                    <h1>
                        {loading ? "..." : error ? "—" : adminCount}
                    </h1>

                    <p>Registered administrators</p>

                </div>

                <div className="stat-card user-card">

                    <h3>Total Users</h3>

                    <h1>
                        {loading ? "..." : error ? "—" : userCount}
                    </h1>

                    <p>Registered users</p>

                </div>

            </div>

            {error && <p className="message" role="alert">{error}</p>}

            <div className="welcome-card">

                <h2>Management System</h2>

                <p>
                    Manage your administrators and users
                    efficiently using this application.
                    You can add new records, view existing
                    records, update information and delete
                    records.
                </p>

            </div>

        </div>
    );
}

export default Dashboard;