package com.iaforeveryone.keybox;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KeyBoxPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
