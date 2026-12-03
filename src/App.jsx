import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./components/nav.jsx";
import Dashboard from "./pages/dashboard.jsx";
import Admin from "./pages/admin.jsx";
import User from "./pages/user.jsx";

import "./App.css";

function App() {

    return (

        <BrowserRouter>

            <Navbar />

            <Routes>

                <Route
                    path="/"
                    element={<Dashboard />}
                />

                <Route
                    path="/admin"
                    element={<Admin />}
                />

                <Route
                    path="/user"
                    element={<User />}
                />

            </Routes>

        </BrowserRouter>

    );
}

export default App;