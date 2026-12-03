import { NavLink } from "react-router-dom";

function Navbar() {
    return (
        <nav className="navbar">

            <div className="logo">
                MongoManage
            </div>

            <div className="nav-links">

                <NavLink to="/">
                    Dashboard
                </NavLink>

                <NavLink to="/admin">
                    Admin
                </NavLink>

                <NavLink to="/user">
                    Users
                </NavLink>

            </div>

        </nav>
    );
}

export default Navbar;