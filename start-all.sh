#!/bin/bash
# Frontend and Backend Startup Script for macOS/Linux

echo ""
echo "======================================"
echo "Waste Zero - Integrated Start Script"
echo "======================================"
echo ""

# Get the script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Define paths
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

echo "Starting Backend Server..."
echo "├─ Location: $BACKEND_DIR"
echo "├─ Port: 5000"
echo "└─ Command: npm start"
echo ""

# Start Backend in background
cd "$BACKEND_DIR"
npm start &
BACKEND_PID=$!

sleep 3

echo "Starting Frontend Dev Server..."
echo "├─ Location: $FRONTEND_DIR"
echo "├─ Port: 5173"
echo "└─ Command: npm run dev"
echo ""

# Start Frontend in background
cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "======================================"
echo "✅ Both servers starting!"
echo "======================================"
echo ""
echo "Frontend:  http://localhost:5173"
echo "Backend:   http://localhost:5000"
echo "API:       http://localhost:5000/api"
echo ""
echo "Process IDs:"
echo "├─ Backend:  $BACKEND_PID"
echo "└─ Frontend: $FRONTEND_PID"
echo ""

# Wait for both processes
wait $BACKEND_PID $FRONTEND_PID
