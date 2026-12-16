module.exports = {
  apps: [
    {
      name: 'diacalc',
      script: './server.mjs',
      cwd: __dirname,
      max_memory_restart: '200M',
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: 8091,
      },
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      time: true,
    },
  ],
}
