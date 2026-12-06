const mongoose = require('mongoose');
const Ticket = require('./models/Ticket');
require('dotenv').config();

const sampleTickets = [
  {
    bankName: "People's Bank",
    ticketId: 'PB-001',
    issueDescription: 'Network connectivity issue',
    status: 'Resolved',
    assignedTechnician: 'John Doe',
    requester: 'IT Support',
    subject: 'Internet down',
    createdDate: new Date('2024-04-01'),
    dueDate: new Date('2024-04-02'),
    resolvedDate: new Date('2024-04-01'),
    sla: 'SLA Met',
    fitOperator: 'Operator A'
  },
  {
    bankName: 'HDFC Bank',
    ticketId: 'HDFC-001',
    issueDescription: 'Server maintenance',
    status: 'In Progress',
    assignedTechnician: 'Jane Smith',
    requester: 'System Admin',
    subject: 'Server update',
    createdDate: new Date('2024-04-15'),
    dueDate: new Date('2024-04-16'),
    sla: 'SLA Met',
    fitOperator: 'Operator B'
  },
  {
    bankName: 'Daily Bank',
    ticketId: 'DB-001',
    issueDescription: 'Password reset',
    status: 'Assigned',
    assignedTechnician: 'Bob Wilson',
    requester: 'User',
    subject: 'Cannot login',
    createdDate: new Date('2024-05-01'),
    sla: 'SLA Met',
    fitOperator: 'Operator C'
  },
  {
    bankName: "People's Bank",
    ticketId: 'PB-002',
    issueDescription: 'Email system down',
    status: 'Resolved',
    assignedTechnician: 'Alice Brown',
    requester: 'HR Department',
    subject: 'Email not working',
    createdDate: new Date('2024-04-20'),
    dueDate: new Date('2024-04-21'),
    resolvedDate: new Date('2024-04-20'),
    sla: 'SLA Met',
    fitOperator: 'Operator A'
  },
  {
    bankName: 'HDFC Bank',
    ticketId: 'HDFC-002',
    issueDescription: 'Database backup failed',
    status: 'Closed',
    assignedTechnician: 'Charlie Davis',
    requester: 'DB Admin',
    subject: 'Backup error',
    createdDate: new Date('2024-04-10'),
    dueDate: new Date('2024-04-11'),
    resolvedDate: new Date('2024-04-10'),
    sla: 'SLA Violated',
    fitOperator: 'Operator B'
  },
  {
    bankName: 'Daily Bank',
    ticketId: 'DB-002',
    issueDescription: 'Printer not working',
    status: 'In Progress',
    assignedTechnician: 'Eve Garcia',
    requester: 'Office Staff',
    subject: 'Printer issue',
    createdDate: new Date('2024-05-05'),
    sla: 'SLA Met',
    fitOperator: 'Operator C'
  },
  {
    bankName: "People's Bank",
    ticketId: 'PB-003',
    issueDescription: 'VPN connection issue',
    status: 'Assigned',
    assignedTechnician: 'Frank Miller',
    requester: 'Remote User',
    subject: 'VPN not connecting',
    createdDate: new Date('2024-05-10'),
    sla: 'SLA Met',
    fitOperator: 'Operator A'
  },
  {
    bankName: 'HDFC Bank',
    ticketId: 'HDFC-003',
    issueDescription: 'Application crash',
    status: 'Resolved',
    assignedTechnician: 'Grace Lee',
    requester: 'Developer',
    subject: 'App crashing',
    createdDate: new Date('2024-04-25'),
    dueDate: new Date('2024-04-26'),
    resolvedDate: new Date('2024-04-25'),
    sla: 'SLA Met',
    fitOperator: 'Operator B'
  }
];

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    // Clear existing tickets
    await Ticket.deleteMany({});
    console.log('Cleared existing tickets');

    // Insert sample tickets
    await Ticket.insertMany(sampleTickets);
    console.log('Sample tickets added successfully');

    mongoose.connection.close();
    console.log('Database connection closed');
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}

seedDatabase();