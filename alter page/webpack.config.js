const path=require('path');

module.exports={
    mode: 'production',
    entry: { //background is bundled too, so it can share src/checked.ts with the content script
        'content script bundle': './src/main.ts',
        'background': './src/background.ts'
    },
    module: {
        rules: [
            {
                test: /\.ts$/,
                include: [
                    path.resolve(__dirname, 'src')
                ],
                use: 'ts-loader'
            }
        ]
    },
    resolve: {
        extensions: ['.ts', '.js']
    },
    output: {
        publicPath: 'dist',
        filename: '[name].js',
        path: path.resolve(__dirname, 'dist')
    }
};