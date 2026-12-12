package com.rentulo.app.test;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RentuloDiditPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
