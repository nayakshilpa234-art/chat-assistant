// App.jsx
import React from 'react';
import { BrowserRouter as Router, Route, Switch } from 'react-router-dom';
import AdminDashboard from './AdminDashboard';
import UserDashboard from './UserDashboard';
// Import other components...

const App = () => {
    return (
        <Router>
            <Switch>
                <Route path='/admin' component={AdminDashboard} />
                <Route path='/user' component={UserDashboard} />
                {/* Other routes can be placed here */}
            </Switch>
        </Router>
    );
};

export default App;