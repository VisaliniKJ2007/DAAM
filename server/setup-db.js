require('dotenv').config();
const { sequelize } = require('./models');

const setupDatabase = async () => {
  try {
    console.log('🔄 Starting database setup...');
    
    // Test database connection
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
    
    // Sync all models (create tables if they don't exist)
    console.log('🔄 Creating/updating database tables...');
    await sequelize.sync({ alter: true });
    console.log('✅ Database tables synchronized successfully.');
    
    // Create default admin user if none exists
    const { User } = require('./models');
    const adminCount = await User.count({ where: { role: 'admin' } });
    
    if (adminCount === 0) {
      console.log('🔄 Creating default admin user...');
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 12);
      
      await User.create({
        name: 'System Administrator',
        email: 'admin@daams.local',
        password: hashedPassword,
        role: 'admin',
        isActive: true
      });
      
      console.log('✅ Default admin user created:');
      console.log('   Email: admin@daams.local');
      console.log('   Password: admin123');
      console.log('   ⚠️  Please change this password after first login!');
    } else {
      console.log('✅ Admin user already exists.');
    }
    
    // Create upload directory if it doesn't exist
    const fs = require('fs');
    const uploadDir = process.env.UPLOAD_PATH || './uploads';
    
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
      console.log(`✅ Created upload directory: ${uploadDir}`);
    }
    
    console.log('🎉 Database setup completed successfully!');
    console.log('\n📋 Next steps:');
    console.log('1. Start the server: npm run dev');
    console.log('2. Visit: http://localhost:5000/health');
    console.log('3. Login with admin credentials and change password');
    
  } catch (error) {
    console.error('❌ Database setup failed:', error);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
};

// Run setup if this file is executed directly
if (require.main === module) {
  setupDatabase();
}

module.exports = setupDatabase;
