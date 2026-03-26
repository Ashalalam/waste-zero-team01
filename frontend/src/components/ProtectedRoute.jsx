import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  // While loading, show loading state and DON'T redirect
  // This prevents the login redirect during token verification
  if (loading) {
    return <div style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      height: "100vh",
      fontSize: 18,
      color: "#666"
    }}>Loading...</div>;
  }

  const token = localStorage.getItem("token");

  // After loading, if no user and no token, redirect to login
  if (!user && !token) {
    return <Navigate to="/login" replace />;
  }

  // If user exists and has role restrictions
  if (user && allowedRoles && allowedRoles.length > 0) {
    const userRole = user.role?.toLowerCase();
    
    // Check if user's role is allowed
    if (!allowedRoles.includes(userRole)) {
      // Redirect to appropriate dashboard based on role
      if (userRole === "ngo") {
        return <Navigate to="/ngo-dashboard" replace />;
      } else if (userRole === "volunteer") {
        return <Navigate to="/volunteer-dashboard" replace />;
      } else {
        return <Navigate to="/login" replace />;
      }
    }
  }

  // All checks passed, render the protected component
  return children;
};

export default ProtectedRoute;
